let lastIndex = 0;
const editor = document.getElementById("editor");
const table = document.getElementById("csvTable");

const findText = document.getElementById("findText");
const replaceText = document.getElementById("replaceText");
const startMarkerInput = document.getElementById("startMarker");
const endMarkerInput = document.getElementById("endMarker");

editor.addEventListener("input", renderCSV);
const toast = document.getElementById("toast");
let toastTimer;

let csvData = [];
let filteredData = [];
let filters = {}; // { columnIndex: value }
let draggedRow = null;
let draggedCell = null;
let draggedColIndex = null;
let draggedRowIndex = null;

function showToast(message = "Copied to clipboard") {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1500);
}

function parseCSV() {
  const lines = editor.value.trim().split("\n");
  csvData = lines.map(line => line.split(",").map(cell => cell.trim()));
  return csvData;
}

function getColumnValues(columnIndex) {
  if (csvData.length === 0) return [];
  // Skip header row (index 0) when collecting values
  const values = csvData.slice(1).map(row => row[columnIndex] || "");
  return [...new Set(values)].sort();
}

function countValueOccurrences(columnIndex, value) {
  return csvData.slice(1).filter(row => (row[columnIndex] || "") === value).length;
}

function updateFilterControls() {
  const filterPanel = document.getElementById("filterControls");
  filterPanel.innerHTML = "";

  if (csvData.length === 0) return;

  const headerRow = csvData[0];
  headerRow.forEach((header, colIndex) => {
    const values = getColumnValues(colIndex);
    
    const filterItem = document.createElement("div");
    filterItem.className = "filter-item";

    const label = document.createElement("label");
    label.textContent = `${header}:`;
    
    const select = document.createElement("select");
    select.dataset.columnIndex = colIndex;
    
    const defaultOption = document.createElement("option");
    defaultOption.value = "";
    defaultOption.textContent = "All";
    select.appendChild(defaultOption);

    values.forEach(value => {
      const count = countValueOccurrences(colIndex, value);
      const option = document.createElement("option");
      option.value = value;
      option.textContent = `${value} (${count})`;
      select.appendChild(option);
    });

    if (filters[colIndex]) {
      select.value = filters[colIndex];
    }

    select.addEventListener("change", (e) => {
      if (e.target.value) {
        filters[colIndex] = e.target.value;
      } else {
        delete filters[colIndex];
      }
      applyFilters();
    });

    filterItem.appendChild(label);
    filterItem.appendChild(select);
    filterPanel.appendChild(filterItem);
  });
}

function applyFilters() {
  filteredData = csvData.filter((row, index) => {
    if (index === 0) return true; // Always include header
    
    for (let colIndex in filters) {
      if ((row[colIndex] || "") !== filters[colIndex]) {
        return false;
      }
    }
    return true;
  });
  renderTable();
}

function clearAllFilters() {
  filters = {};
  document.querySelectorAll("#filterControls select").forEach(select => {
    select.value = "";
  });
  applyFilters();
}

function renderCSV() {
  parseCSV();
  updateFilterControls();
  applyFilters();
}

function renderTable() {
  table.innerHTML = "";
  const dataToRender = Object.keys(filters).length > 0 ? filteredData : csvData;

  dataToRender.forEach((row, displayRowIndex) => {
    const tr = document.createElement("tr");
    
    // Find the actual row index in csvData
    let actualRowIndex = displayRowIndex;
    if (Object.keys(filters).length > 0) {
      actualRowIndex = csvData.indexOf(row);
    }
    
    tr.dataset.actualIndex = actualRowIndex;
    tr.dataset.displayIndex = displayRowIndex;

    row.forEach((cellText, colIndex) => {
      const cell = document.createElement(displayRowIndex === 0 ? "th" : "td");
      
      const textSpan = document.createElement("span");
      textSpan.textContent = cellText;
      textSpan.className = "cell-text";
      
      cell.appendChild(textSpan);

      const btn = document.createElement("button");
      btn.textContent = "📋";
      btn.className = "copy-btn";

      btn.onclick = (e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(cellText);
        showToast(cellText + " copied to clipboard");
      };

      cell.appendChild(btn);

      // Make data cells editable and draggable (not header cells)
      if (displayRowIndex !== 0) {
        cell.addEventListener("dblclick", () => makeEditable(cell, actualRowIndex, colIndex));
        
        // Add drag and drop for column reordering within row
        cell.draggable = true;
        cell.addEventListener("dragstart", handleCellDragStart);
        cell.addEventListener("dragover", handleCellDragOver);
        cell.addEventListener("drop", handleCellDrop);
        cell.addEventListener("dragend", handleCellDragEnd);
        cell.addEventListener("dragenter", handleCellDragEnter);
        cell.addEventListener("dragleave", handleCellDragLeave);
      }

      tr.appendChild(cell);
    });

    table.appendChild(tr);
  });
}

function makeEditable(cell, rowIndex, colIndex) {
  const currentText = csvData[rowIndex][colIndex];
  
  cell.classList.add("editing");
  cell.innerHTML = "";
  
  const input = document.createElement("input");
  input.type = "text";
  input.value = currentText;
  cell.appendChild(input);
  
  input.focus();
  input.select();

  function saveEdit() {
    const newValue = input.value;
    csvData[rowIndex][colIndex] = newValue;
    editor.value = csvData.map(row => row.join(", ")).join("\n");
    cell.classList.remove("editing");
    renderTable();
  }

  input.addEventListener("blur", saveEdit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      saveEdit();
    } else if (e.key === "Escape") {
      cell.classList.remove("editing");
      renderTable();
    }
  });
}

// Cell drag and drop handlers for column reordering within rows
function handleCellDragStart(e) {
  draggedCell = this;
  draggedColIndex = Array.from(this.parentNode.children).indexOf(this);
  draggedRowIndex = parseInt(this.parentNode.dataset.actualIndex);
  this.classList.add("dragging");
  e.dataTransfer.effectAllowed = "move";
}

function handleCellDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = "move";
}

function handleCellDragEnter(e) {
  const cell = this;
  if (cell !== draggedCell && cell.parentNode === draggedCell.parentNode) {
    cell.classList.add("drag-over");
  }
}

function handleCellDragLeave(e) {
  if (e.target === this) {
    this.classList.remove("drag-over");
  }
}

function handleCellDrop(e) {
  e.preventDefault();
  
  const targetCell = this;
  const targetColIndex = Array.from(targetCell.parentNode.children).indexOf(targetCell);
  const targetRowIndex = parseInt(targetCell.parentNode.dataset.actualIndex);

  // Only swap if in the same row and different columns
  if (draggedRowIndex === targetRowIndex && draggedColIndex !== targetColIndex) {
    const row = csvData[draggedRowIndex];
    const temp = row[draggedColIndex];
    row[draggedColIndex] = row[targetColIndex];
    row[targetColIndex] = temp;

    editor.value = csvData.map(row => row.join(", ")).join("\n");
    renderTable();
  }
}

function handleCellDragEnd(e) {
  this.classList.remove("dragging");
  document.querySelectorAll("td, th").forEach(cell => cell.classList.remove("drag-over"));
  draggedCell = null;
  draggedColIndex = null;
  draggedRowIndex = null;
}

/* Find & Replace */

function unescapeString(str) {
  return str.replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t');
}

function findNext() {
  let find = findText.value;
  if (!find) return;
  find = unescapeString(find);

  const index = editor.value.indexOf(find, lastIndex);
  if (index !== -1) {
    editor.focus();
    editor.setSelectionRange(index, index + find.length);
    lastIndex = index + find.length;
  } else {
    lastIndex = 0;
    alert("No more matches");
  }
}

function replaceOne() {
  if (editor.selectionStart !== editor.selectionEnd) {
    const replacement = unescapeString(replaceText.value);
    editor.setRangeText(
      replacement,
      editor.selectionStart,
      editor.selectionEnd,
      "end"
    );
    renderCSV();
  }
}

function replaceAll() {
  if (!findText.value) return;
  const find = unescapeString(findText.value);
  const replace = unescapeString(replaceText.value);
  editor.value = editor.value.split(find).join(replace);
  renderCSV();
}

function replaceBetweenMarkers() {
  const find = unescapeString(findText.value);
  const replace = unescapeString(replaceText.value);
  const startMarker = unescapeString(startMarkerInput.value) || '<!-- start -->';
  const endMarker = unescapeString(endMarkerInput.value) || '<!-- end -->';
  if (!find) return;

  const content = editor.value;
  let result = '';
  let pos = 0;

  while (pos < content.length) {
    const sIdx = content.indexOf(startMarker, pos);
    if (sIdx === -1) {
      result += content.slice(pos);
      break;
    }
    const afterStart = sIdx + startMarker.length;
    const eIdx = content.indexOf(endMarker, afterStart);
    // if no matching end marker, append rest and stop
    if (eIdx === -1) {
      result += content.slice(pos);
      break;
    }

    // append up to and including start marker
    result += content.slice(pos, afterStart);

    // replace only inside the marker region
    const region = content.slice(afterStart, eIdx).split(find).join(replace);
    result += region;

    // append end marker and continue after it
    result += endMarker;
    pos = eIdx + endMarker.length;
  }

  editor.value = result;
  renderCSV();
}
