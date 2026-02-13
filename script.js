let lastIndex = 0;
const editor = document.getElementById("editor");
const table = document.getElementById("csvTable");
const lineNumbers = document.getElementById("lineNumbers");
const fileNameSpan = document.getElementById("fileName");

const findText = document.getElementById("findText");
const replaceText = document.getElementById("replaceText");
const saveMappingToggle = document.getElementById("saveMappingToggle");
const startMarkerInput = document.getElementById("startMarker");
const endMarkerInput = document.getElementById("endMarker");

// Modern find bar elements
const modernFindBar = document.getElementById("modernFindBar");
const modernFindInput = document.getElementById("modernFindInput");
const findCounter = document.getElementById("findCounter");

// Modern find state
let modernFindMatches = [];
let modernFindCurrentIndex = -1;
let suppressModernFindInput = false;
let activeCleanColumnIndex = null;
const lineInfo = document.getElementById("lineInfo");

// Auto-refresh state
let autoRefreshEnabled = false;
const autoRefreshToggle = document.getElementById("autoRefreshToggle");
const themeToggle = document.getElementById("themeToggle");
const THEME_STORAGE_KEY = "csvEditorTheme";

// Row range controls (virtualized table rendering)
const rowRangeStartInput = document.getElementById("rowRangeStart");
const rowRangeEndInput = document.getElementById("rowRangeEnd");
const rowRangeInfo = document.getElementById("rowRangeInfo");
const ROW_RANGE_STORAGE_KEY = "csvRowRange";
let rowRangeStart = 1;
let rowRangeEnd = 5000;

// Background worker (heavy CSV operations)
let csvWorker = null;
let csvWorkerSeq = 0;
const csvWorkerResolvers = new Map();

// Modern find bar event listeners
modernFindInput.addEventListener("input", updateModernFind);
modernFindInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.shiftKey ? findPrevious() : findNext2();
  } else if (e.key === "Escape") {
    closeFindBar();
  }
});

// Keyboard shortcut for find
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "f") {
    e.preventDefault();
    openModernFind();
  }
});

// Removed auto-refresh on input - now using manual refresh button
// editor.addEventListener("input", renderCSV);
editor.addEventListener("input", updateLineNumbers);
editor.addEventListener("scroll", syncLineNumbers);
editor.addEventListener("keyup", syncLineNumbers);
if (rowRangeStartInput) {
  rowRangeStartInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyRowRange();
  });
}
if (rowRangeEndInput) {
  rowRangeEndInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyRowRange();
  });
}
const toast = document.getElementById("toast");
const loadingIndicator = document.getElementById("loadingIndicator");
const CleanarloadingIndicator = document.getElementById(
  "CleanarloadingIndicator",
);
let toastTimer;

// Excel import elements
const excelImportModal = document.getElementById("excelImportModal");
const excelImportFileName = document.getElementById("excelImportFileName");
const excelSheetSelect = document.getElementById("excelSheetSelect");
const excelRowStartInput = document.getElementById("excelRowStart");
const excelRowEndInput = document.getElementById("excelRowEnd");
const excelColStartInput = document.getElementById("excelColStart");
const excelColEndInput = document.getElementById("excelColEnd");
const excelImportHint = document.getElementById("excelImportHint");
let excelImportState = null;
let lastExcelImport = null;

if (excelSheetSelect) {
  excelSheetSelect.addEventListener("change", () => {
    updateExcelImportSheet();
  });
}

// Blacklist state - stores blacklisted values per column
let blacklist = {}; // { columnIndex: [values] }

// Load blacklist from localStorage
function loadBlacklist() {
  const saved = localStorage.getItem("csvBlacklist");
  if (saved) {
    blacklist = JSON.parse(saved);
  }
}

// Save blacklist to localStorage
function saveBlacklist() {
  localStorage.setItem("csvBlacklist", JSON.stringify(blacklist));
}

// Initialize blacklist on load
loadBlacklist();
loadRowRange();
loadTheme();

function showLoading() {
  loadingIndicator.classList.add("show");
}

function hideLoading() {
  loadingIndicator.classList.remove("show");
}

function CleanershowLoading() {
  CleanarloadingIndicator.classList.add("show");
}

function CleanerhideLoading() {
  CleanarloadingIndicator.classList.remove("show");
}

let csvData = [];
let lastFoundIndex = -1; // Store the last found position
let filteredData = [];
let filters = {}; // { columnIndex: value }
let draggedRow = null;
let draggedCell = null;
let draggedColIndex = null;
let draggedRowIndex = null;
let currentFilePath = null; // Track current file path

// Listen for file menu events
if (window.electronAPI) {
  window.electronAPI.onFileSave(() => {
    saveFile();
  });

  window.electronAPI.onFileSaveAs(() => {
    saveFileAs();
  });

  window.electronAPI.onFileOpened((filePath, content) => {
    if (content) {
      editor.value = content;
      currentFilePath = filePath;
      updateFileName(filePath);
      renderCSV();
      showToast("File opened successfully");
    }
  });

  // Listen for zoom events
  window.electronAPI.onZoomIn(() => {
    zoomIn();
  });

  window.electronAPI.onZoomOut(() => {
    zoomOut();
  });

  window.electronAPI.onZoomReset(() => {
    zoomReset();
  });

  window.electronAPI.onEditReplaceSpaces(() => {
    replaceSpacesWithCommas();
  });

  window.electronAPI.onEditRemoveExtraSpaces(() => {
    removeExtraSpaces();
  });

  window.electronAPI.onFindNative(() => {
    openNativeFind();
  });

  window.electronAPI.onFindAdvanced(() => {
    openAdvancedFind();
  });

  window.electronAPI.onNameMappingsOpen(() => {
    openNameMappingManager();
  });

  window.electronAPI.onExcelImportOpen(() => {
    openExcelImport();
  });

  window.electronAPI.onExcelSaveBack(() => {
    saveExcelBack();
  });
}

// Zoom state
let currentZoom = 100;

function zoomIn() {
  currentZoom = Math.min(currentZoom + 10, 200);
  applyZoom();
}

function zoomOut() {
  currentZoom = Math.max(currentZoom - 10, 50);
  applyZoom();
}

function zoomReset() {
  currentZoom = 100;
  applyZoom();
}

function applyZoom() {
  // Use CSS zoom property for proper scaling without affecting scrolling
  document.documentElement.style.zoom = `${currentZoom}%`;
  localStorage.setItem("appZoom", currentZoom);
}

function restoreZoom() {
  const savedZoom = localStorage.getItem("appZoom");
  if (savedZoom) {
    currentZoom = parseInt(savedZoom);
    document.documentElement.style.zoom = `${currentZoom}%`;
  }
}

// Restore zoom on load
window.addEventListener("load", restoreZoom);

function showToast(message = "Copied to clipboard") {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1500);
}

function loadRowRange() {
  const raw = localStorage.getItem(ROW_RANGE_STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(parsed.start)) {
        rowRangeStart = Math.max(1, parseInt(parsed.start, 10));
      }
      if (parsed && Number.isFinite(parsed.end)) {
        rowRangeEnd = Math.max(1, parseInt(parsed.end, 10));
      }
    } catch {
      // ignore invalid storage
    }
  }

  if (rowRangeStartInput) rowRangeStartInput.value = rowRangeStart;
  if (rowRangeEndInput) rowRangeEndInput.value = rowRangeEnd;
}

function saveRowRange() {
  localStorage.setItem(
    ROW_RANGE_STORAGE_KEY,
    JSON.stringify({ start: rowRangeStart, end: rowRangeEnd }),
  );
}

function getActiveData() {
  return Object.keys(filters).length > 0 ? filteredData : csvData;
}

function normalizeRowRange(totalRows) {
  let start = rowRangeStart;
  let end = rowRangeEnd;

  if (rowRangeStartInput) start = parseInt(rowRangeStartInput.value, 10);
  if (rowRangeEndInput) end = parseInt(rowRangeEndInput.value, 10);

  if (!Number.isFinite(start) || start < 1) start = 1;
  if (!Number.isFinite(end) || end < 1) end = totalRows > 0 ? totalRows : 1;
  if (totalRows > 0 && end > totalRows) end = totalRows;
  if (start > end) start = end;

  rowRangeStart = start;
  rowRangeEnd = end;

  if (rowRangeStartInput) rowRangeStartInput.value = start;
  if (rowRangeEndInput) rowRangeEndInput.value = end;

  saveRowRange();
  return { start, end };
}

function updateRowRangeInfo(totalRows, start, end) {
  if (!rowRangeInfo) return;
  if (!totalRows) {
    rowRangeInfo.textContent = "0 rows";
    return;
  }
  rowRangeInfo.textContent = `Showing ${start}-${end} of ${totalRows}`;
}

function applyRowRange() {
  const dataToRender = getActiveData();
  const totalRows = Math.max(0, dataToRender.length - 1);
  const range = normalizeRowRange(totalRows);
  updateRowRangeInfo(totalRows, range.start, range.end);
  renderTable();
}

function getCsvWorker() {
  if (csvWorker) return csvWorker;
  if (typeof Worker === "undefined") return null;

  csvWorker = new Worker("worker.js");
  csvWorker.onmessage = (e) => {
    const { id, ok, result, error } = e.data || {};
    if (!id || !csvWorkerResolvers.has(id)) return;
    const { resolve, reject } = csvWorkerResolvers.get(id);
    csvWorkerResolvers.delete(id);
    if (ok) {
      resolve(result);
    } else {
      reject(new Error(error || "Worker error"));
    }
  };
  csvWorker.onerror = () => {
    showToast("Background worker error");
  };

  return csvWorker;
}

function workerRequest(type, payload) {
  const worker = getCsvWorker();
  if (!worker) {
    return Promise.reject(new Error("Worker not supported"));
  }

  const id = ++csvWorkerSeq;
  worker.postMessage({ id, type, payload });
  return new Promise((resolve, reject) => {
    csvWorkerResolvers.set(id, { resolve, reject });
  });
}

function getVisibleRows() {
  const dataToRender = getActiveData();
  const totalRows = Math.max(0, dataToRender.length - 1);
  if (totalRows === 0) return [];

  const range = normalizeRowRange(totalRows);
  const startIndex = Math.max(1, range.start);
  const endIndex = Math.min(totalRows, range.end);
  if (startIndex > endIndex) return [];

  const rows = [];
  for (let i = startIndex; i <= endIndex; i++) {
    const row = dataToRender[i];
    if (!row) continue;

    let actualRowIndex = i;
    if (Object.keys(filters).length > 0) {
      actualRowIndex = csvData.indexOf(row);
    }

    rows.push({ row, actualIndex: actualRowIndex });
  }

  return rows;
}

function parseCSV() {
  // Don't trim - preserve exact line structure
  const lines = editor.value.split("\n");
  csvData = lines.map((line) => line.split(",").map((cell) => cell.trim()));
  return csvData;
}

function getColumnValues(columnIndex) {
  if (csvData.length === 0) return [];
  // Skip header row (index 0) when collecting values
  const values = csvData.slice(1).map((row) => row[columnIndex] || "");
  // Filter out blacklisted values
  const blacklistedValues = blacklist[columnIndex] || [];
  const filtered = [...new Set(values)]
    .filter((v) => !blacklistedValues.includes(v))
    .sort();
  return filtered;
}

function countValueOccurrences(columnIndex, value) {
  return csvData.slice(1).filter((row) => (row[columnIndex] || "") === value)
    .length;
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

    values.forEach((value) => {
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

    // Add right-click context menu for blacklisting
    select.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const value = select.value;
      if (value) {
        addToBlacklist(colIndex, value);
      }
    });

    // Add tooltip
    select.title = "Right-click to blacklist an item";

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

  // When filters are active, show the full filtered result set.
  if (Object.keys(filters).length > 0) {
    rowRangeStart = 1;
    rowRangeEnd = Math.max(1, filteredData.length - 1);
    if (rowRangeStartInput) rowRangeStartInput.value = rowRangeStart;
    if (rowRangeEndInput) rowRangeEndInput.value = rowRangeEnd;
    saveRowRange();
  }
  renderTable();
}

function clearAllFilters() {
  filters = {};
  document.querySelectorAll("#filterControls select").forEach((select) => {
    select.value = "";
  });
  applyFilters();
}

function renderCSV() {
  parseCSV();
  updateFilterControls();
  applyFilters();
  updateLineNumbers();
}

function updateLineNumbers() {
  const lines = editor.value.split("\n");
  lineNumbers.innerHTML = "";

  lines.forEach((line, index) => {
    const span = document.createElement("span");
    span.textContent = index + 1;
    span.dataset.lineNumber = index + 1;
    span.onclick = () => goToLine(index);
    lineNumbers.appendChild(span);
  });
}

function syncLineNumbers() {
  // Sync scrolling between editor and line numbers
  lineNumbers.scrollTop = editor.scrollTop;
}

function goToLine(lineIndex) {
  const lines = editor.value.split("\n");

  // Validate line index
  if (lineIndex < 0 || lineIndex >= lines.length) return;

  let charIndex = 0;

  // Calculate character position at start of line
  for (let i = 0; i < lineIndex; i++) {
    charIndex += lines[i].length + 1; // +1 for newline
  }

  editor.focus();
  editor.setSelectionRange(charIndex, charIndex + lines[lineIndex].length);

  // Scroll to line
  scrollEditorToLine(lineIndex);

  // Highlight in table
  highlightTableRow(lineIndex, "");

  // Update visual indicator on line numbers
  document.querySelectorAll(".line-numbers span").forEach((span) => {
    span.classList.remove("active");
  });
  const targetSpan = document.querySelector(
    `[data-line-number="${lineIndex + 1}"]`,
  );
  if (targetSpan) {
    targetSpan.classList.add("active");
  }
}

function renderTable() {
  table.innerHTML = "";
  const dataToRender = getActiveData();
  if (dataToRender.length === 0) {
    updateRowRangeInfo(0, 0, 0);
    return;
  }

  const totalRows = Math.max(0, dataToRender.length - 1);
  const range = normalizeRowRange(totalRows);
  updateRowRangeInfo(totalRows, range.start, range.end);

  const renderRow = (row, displayRowIndex, actualRowIndex) => {
    const tr = document.createElement("tr");
    tr.dataset.actualIndex = actualRowIndex;
    tr.dataset.displayIndex = displayRowIndex;

    row.forEach((cellText, colIndex) => {
      const cell = document.createElement(displayRowIndex === 0 ? "th" : "td");

      const textSpan = document.createElement("span");
      textSpan.textContent = cellText;
      textSpan.className = "cell-text";

      cell.appendChild(textSpan);

      const btn = document.createElement("button");
      btn.className = "copy-btn";

      // For header cells, add column copy button
      if (displayRowIndex === 0) {
        // Copy column button
        btn.textContent = "📋";
        btn.title = "Copy entire column";
        btn.onclick = (e) => {
          e.stopPropagation();
          copyColumnToClipboard(colIndex);
        };

        cell.appendChild(btn);

        // ===== NEW BUTTON (right side) =====
        const cleanBtn = document.createElement("button");
        cleanBtn.className = "clean-btn";
        cleanBtn.textContent = "🧹"; // or ✨ or 🔧
        cleanBtn.title = "Clean / group names in this column";
        cleanBtn.onclick = (e) => {
          e.stopPropagation();
          openNameCleanerForColumn(colIndex);
        };

        cell.appendChild(cleanBtn);
        tr.appendChild(cell);
        return; // IMPORTANT: stop here for header cell
      } else {
        // For data cells, add cell copy button
        btn.textContent = "📋";
        btn.onclick = (e) => {
          e.stopPropagation();
          navigator.clipboard.writeText(cellText);
          showToast(cellText + " copied to clipboard");
        };
      }

      cell.appendChild(btn);

      // Make data cells editable and draggable (not header cells)
      if (displayRowIndex !== 0) {
        cell.addEventListener("dblclick", () =>
          makeEditable(cell, actualRowIndex, colIndex),
        );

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
  };

  // Header row
  renderRow(dataToRender[0], 0, 0);

  if (totalRows === 0) return;

  const startIndex = Math.max(1, range.start);
  const endIndex = Math.min(totalRows, range.end);
  if (startIndex > endIndex) return;

  for (let i = startIndex; i <= endIndex; i++) {
    const row = dataToRender[i];
    if (!row) continue;

    let actualRowIndex = i;
    if (Object.keys(filters).length > 0) {
      actualRowIndex = csvData.indexOf(row);
    }

    renderRow(row, i, actualRowIndex);
  }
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
    editor.value = csvData.map((row) => row.join(", ")).join("\n");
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
  const targetColIndex = Array.from(targetCell.parentNode.children).indexOf(
    targetCell,
  );
  const targetRowIndex = parseInt(targetCell.parentNode.dataset.actualIndex);

  // Only swap if in the same row and different columns
  if (
    draggedRowIndex === targetRowIndex &&
    draggedColIndex !== targetColIndex
  ) {
    const row = csvData[draggedRowIndex];
    const temp = row[draggedColIndex];
    row[draggedColIndex] = row[targetColIndex];
    row[targetColIndex] = temp;

    editor.value = csvData.map((row) => row.join(", ")).join("\n");
    renderTable();
  }
}

function handleCellDragEnd(e) {
  this.classList.remove("dragging");
  document
    .querySelectorAll("td, th")
    .forEach((cell) => cell.classList.remove("drag-over"));
  draggedCell = null;
  draggedColIndex = null;
  draggedRowIndex = null;
}

/* Find & Replace */

function unescapeString(str) {
  return str.replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\t/g, "\t");
}

function findNext() {
  let find = findText.value;
  if (!find) return;

  showLoading();

  setTimeout(() => {
    find = unescapeString(find);

    const index = editor.value.indexOf(find, lastIndex);
    if (index !== -1) {
      editor.focus();
      editor.setSelectionRange(index, index + find.length);
      lastIndex = index + find.length;
      lastFoundIndex = index; // Store the found index

      // Find the line number and position
      const beforeText = editor.value.substring(0, index);
      const lineNumber = beforeText.split("\n").length - 1;
      const lineStartIndex = editor.value.lastIndexOf("\n", index) + 1;
      const colNumber = index - lineStartIndex;

      // Display line and column info (clickable)
      lineInfo.textContent = `Line: ${lineNumber + 1}, Col: ${colNumber + 1}`;
      lineInfo.style.cursor = "pointer";
      lineInfo.onclick = () => goToFoundPosition();

      // Scroll editor to show the found text
      scrollEditorToLine(lineNumber);
    } else {
      lastIndex = 0;
      lastFoundIndex = -1;
      lineInfo.textContent = "";
      lineInfo.style.cursor = "default";
      lineInfo.onclick = null;
      showToast("No more matches");
    }

    hideLoading();
  }, 100);
}

function goToFoundPosition() {
  if (lastFoundIndex === -1) return;

  editor.focus();
  editor.setSelectionRange(
    lastFoundIndex,
    lastFoundIndex + findText.value.length,
  );

  const beforeText = editor.value.substring(0, lastFoundIndex);
  const lineNumber = beforeText.split("\n").length - 1;

  scrollEditorToLine(lineNumber);
}

function scrollEditorToLine(lineNumber) {
  // Calculate the character position at the start of the line
  const lines = editor.value.split("\n");
  let charPosition = 0;

  for (let i = 0; i < lineNumber; i++) {
    charPosition += lines[i].length + 1; // +1 for newline character
  }

  // Create a temporary span to measure the scroll position
  const tempDiv = document.createElement("div");
  tempDiv.style.visibility = "hidden";
  tempDiv.style.position = "absolute";
  tempDiv.style.whiteSpace = "pre";
  tempDiv.style.fontFamily = window.getComputedStyle(editor).fontFamily;
  tempDiv.style.fontSize = window.getComputedStyle(editor).fontSize;
  tempDiv.style.lineHeight = window.getComputedStyle(editor).lineHeight;
  tempDiv.style.width = window.getComputedStyle(editor).width;

  // Get text up to the target line
  const textUpToLine = editor.value.substring(0, charPosition);
  tempDiv.textContent = textUpToLine;
  document.body.appendChild(tempDiv);

  // Get the scroll height needed
  const scrollHeight = tempDiv.offsetHeight;
  document.body.removeChild(tempDiv);

  // Scroll with offset to center the line
  const lineHeight = parseInt(window.getComputedStyle(editor).lineHeight);
  editor.scrollTop = Math.max(0, scrollHeight - editor.clientHeight / 3);
}

function highlightTableRow(lineNumber, searchText) {
  // Remove previous highlights
  document.querySelectorAll("td.found, th.found").forEach((cell) => {
    cell.classList.remove("found");
  });

  // Find and highlight the matching cell in the table
  const row = table.querySelector(`tr[data-actual-index="${lineNumber}"]`);
  if (!row) {
    showToast("Row not in visible range");
    return;
  }

  const cells = row.querySelectorAll("td, th");

  if (searchText === "") {
    // If no search text, just highlight the entire row
    cells.forEach((cell) => {
      cell.classList.add("found");
    });

    // Scroll row into view
    row.scrollIntoView({ behavior: "smooth", block: "center" });
  } else {
    // Highlight cells that contain the search text
    let foundAny = false;
    cells.forEach((cell) => {
      if (cell.textContent.includes(searchText)) {
        cell.classList.add("found");
        foundAny = true;
      }
    });

    if (foundAny) {
      // Scroll to the first found cell
      row.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
}

function replaceOne() {
  if (editor.selectionStart !== editor.selectionEnd) {
    showLoading();
    setTimeout(() => {
      const replacement = unescapeString(replaceText.value);
      editor.setRangeText(
        replacement,
        editor.selectionStart,
        editor.selectionEnd,
        "end",
      );
      renderCSV();
      saveFindReplaceMappingIfChecked();
      showToast("Text replaced");
      hideLoading();
    }, 100);
  }
}

async function replaceAll() {
  if (!findText.value) return;
  showLoading();
  try {
    const find = unescapeString(findText.value);
    const replace = unescapeString(replaceText.value);
    let result;

    try {
      result = await workerRequest("replaceAll", {
        text: editor.value,
        find,
        replace,
      });
    } catch {
      const originalLength = editor.value.split(find).length;
      const newText = editor.value.split(find).join(replace);
      result = { text: newText, count: originalLength - 1 };
    }

    editor.value = result.text;
    renderCSV();
    saveFindReplaceMappingIfChecked();
    showToast(`Replaced ${result.count} occurrences`);
  } finally {
    hideLoading();
  }
}

function saveFindReplaceMappingIfChecked() {
  if (!saveMappingToggle || !saveMappingToggle.checked) return;
  const find = unescapeString(findText.value || "").trim();
  const replace = unescapeString(replaceText.value || "").trim();
  if (!find || !replace) return;

  const STORAGE_KEY = "nameCleanerReplacements";
  let existing = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) existing = JSON.parse(raw);
  } catch {
    existing = [];
  }

  const map = {};
  existing.forEach((item) => {
    if (!item.correct_name) return;
    map[item.correct_name] = new Set(item.incorrect_names || []);
  });

  if (!map[replace]) map[replace] = new Set();
  map[replace].add(find);

  const result = Object.entries(map).map(([correct_name, set]) => ({
    correct_name,
    incorrect_names: Array.from(set),
  }));

  localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
}

function replaceBetweenMarkers() {
  const find = unescapeString(findText.value);
  const replace = unescapeString(replaceText.value);
  const startMarker =
    unescapeString(startMarkerInput.value) || "<!-- start -->";
  const endMarker = unescapeString(endMarkerInput.value) || "<!-- end -->";
  if (!find) return;

  showLoading();
  setTimeout(() => {
    const content = editor.value;
    let result = "";
    let pos = 0;
    let replacementCount = 0;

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
      const region = content.slice(afterStart, eIdx);
      const newRegion = region.split(find).join(replace);
      replacementCount += region.split(find).length - 1;
      result += newRegion;

      // append end marker and continue after it
      result += endMarker;
      pos = eIdx + endMarker.length;
    }

    editor.value = result;
    renderCSV();
    showToast(`Replaced ${replacementCount} occurrences between markers`);
    hideLoading();
  }, 100);
}
/* File Operations */

async function openFile() {
  if (!window.electronAPI) {
    showToast("File operations only available in Electron app");
    return;
  }

  const result = await window.electronAPI.openFile();
  if (result.success) {
    editor.value = result.content;
    currentFilePath = result.filePath;
    updateFileName(result.filePath);
    renderCSV();
    showToast("File opened successfully");
  }
}

async function saveFile() {
  if (!window.electronAPI) {
    showToast("File operations only available in Electron app");
    return;
  }

  showLoading();
  const result = await window.electronAPI.saveFile(editor.value);
  hideLoading();

  if (result.success) {
    currentFilePath = result.filePath;
    updateFileName(result.filePath);
    showToast("✓ File saved: " + result.filePath.split("\\").pop());
  } else {
    showToast("Save cancelled");
  }
}

async function saveFileAs() {
  if (!window.electronAPI) {
    showToast("File operations only available in Electron app");
    return;
  }

  showLoading();
  const result = await window.electronAPI.saveFileAs(editor.value);
  hideLoading();

  if (result.success) {
    currentFilePath = result.filePath;
    updateFileName(result.filePath);
    showToast("✓ File saved as: " + result.filePath.split("\\").pop());
  } else {
    showToast("Save cancelled");
  }
}

async function openExcelImport() {
  if (!window.electronAPI) {
    showToast("Excel import only available in Electron app");
    return;
  }

  const result = await window.electronAPI.openExcelFile();
  if (!result || !result.success) {
    if (result && result.error) {
      showToast(result.error);
    }
    return;
  }

  excelImportState = {
    filePath: result.filePath,
    sheets: Array.isArray(result.sheets) ? result.sheets : []
  };

  if (excelImportFileName) {
    const baseName = result.filePath.split("\\").pop() || result.filePath.split("/").pop();
    excelImportFileName.textContent = baseName || "Selected file";
  }

  if (excelSheetSelect) {
    excelSheetSelect.innerHTML = "";
    excelImportState.sheets.forEach((sheet) => {
      const opt = document.createElement("option");
      opt.value = sheet.name;
      opt.textContent = sheet.name;
      excelSheetSelect.appendChild(opt);
    });
  }

  updateExcelImportSheet();
  if (excelImportModal) {
    excelImportModal.style.display = "block";
  }
}

function closeExcelImportModal() {
  if (excelImportModal) {
    excelImportModal.style.display = "none";
  }
}

function updateExcelImportSheet() {
  if (!excelImportState || !excelImportState.sheets.length) return;
  const selected = excelSheetSelect ? excelSheetSelect.value : excelImportState.sheets[0].name;
  const sheet = excelImportState.sheets.find((s) => s.name === selected) || excelImportState.sheets[0];
  if (!sheet) return;

  const maxRow = Math.max(1, sheet.maxRow || 1);
  const maxCol = Math.max(1, sheet.maxCol || 1);
  const headers = Array.isArray(sheet.headers) && sheet.headers.length
    ? sheet.headers
    : Array.from({ length: maxCol }, (_, idx) => `Column ${idx + 1}`);

  if (excelRowStartInput) excelRowStartInput.value = 1;
  if (excelRowEndInput) excelRowEndInput.value = maxRow;
  populateExcelColumnSelects(headers, maxCol);

  if (excelImportHint) {
    excelImportHint.textContent = `Sheet has up to ${maxRow} rows and ${maxCol} columns.`;
  }
}

function populateExcelColumnSelects(headers, maxCol) {
  if (!excelColStartInput || !excelColEndInput) return;
  excelColStartInput.innerHTML = "";
  excelColEndInput.innerHTML = "";

  for (let i = 0; i < maxCol; i++) {
    const label = headers[i] || `Column ${i + 1}`;
    const optStart = document.createElement("option");
    optStart.value = String(i + 1);
    optStart.textContent = label;
    const optEnd = document.createElement("option");
    optEnd.value = String(i + 1);
    optEnd.textContent = label;
    excelColStartInput.appendChild(optStart);
    excelColEndInput.appendChild(optEnd);
  }

  excelColStartInput.value = "1";
  excelColEndInput.value = String(maxCol);
}

async function confirmExcelImport() {
  if (!excelImportState) {
    showToast("No Excel file selected");
    return;
  }

  const sheetName = excelSheetSelect ? excelSheetSelect.value : null;
  const startRow = excelRowStartInput ? parseInt(excelRowStartInput.value, 10) : 1;
  const endRow = excelRowEndInput ? parseInt(excelRowEndInput.value, 10) : startRow;
  const startCol = excelColStartInput ? parseInt(excelColStartInput.value, 10) : 1;
  const endCol = excelColEndInput ? parseInt(excelColEndInput.value, 10) : startCol;

  if (!sheetName) {
    showToast("Select a sheet");
    return;
  }
  if (!Number.isFinite(startRow) || !Number.isFinite(endRow) || startRow < 1 || endRow < 1) {
    showToast("Invalid row range");
    return;
  }
  if (!startCol || !endCol) {
    showToast("Invalid column range");
    return;
  }

  showLoading();
  const result = await window.electronAPI.importExcelRange({
    filePath: excelImportState.filePath,
    sheetName,
    startRow,
    endRow,
    startCol,
    endCol
  });
  hideLoading();

  if (!result || !result.success) {
    showToast(result && result.error ? result.error : "Import failed");
    return;
  }

  editor.value = result.csv || "";
  currentFilePath = null;
  lastExcelImport = {
    filePath: excelImportState.filePath,
    sheetName,
    startRow,
    startCol
  };
  if (result.fileName) {
    updateFileName(`Imported: ${result.fileName}`);
  }
  renderCSV();
  closeExcelImportModal();
  showToast("Excel range imported");
}

async function saveExcelBack() {
  if (!window.electronAPI) {
    showToast("Excel save only available in Electron app");
    return;
  }
  if (!lastExcelImport) {
    showToast("No Excel import to save back");
    return;
  }

  parseCSV();
  if (!csvData.length) {
    showToast("Nothing to save");
    return;
  }

  showLoading();
  const result = await window.electronAPI.saveExcelRange({
    filePath: lastExcelImport.filePath,
    sheetName: lastExcelImport.sheetName,
    startRow: lastExcelImport.startRow,
    startCol: lastExcelImport.startCol,
    data: csvData
  });
  hideLoading();

  if (!result || !result.success) {
    showToast(result && result.error ? result.error : "Save failed");
    return;
  }

  showToast("Excel file updated");
}

function loadFile(filePath) {
  // This would be called when file is opened via menu
  // The Electron process will trigger this through IPC
}

function updateFileName(filePath) {
  if (!fileNameSpan) return;
  if (filePath) {
    const fileName = filePath.split("\\").pop() || filePath.split("/").pop();
    fileNameSpan.textContent = `📄 ${fileName}`;
  } else {
    fileNameSpan.textContent = "Unsaved File";
  }
}

function replaceSpacesWithCommas() {
  const lines = editor.value.split(/\r?\n/);

  const result = lines.map(line => {
    // split by commas or spaces (any amount)
    const parts = line.split(/[,\s]+/).filter(Boolean);
    return parts.join(", ");
  }).join("\n");

  editor.value = result;
  updateLineNumbers();
  showToast("Names normalized");
}




function removeExtraSpaces() {
  const lines = editor.value.split("\n");
  // Process each line: trim leading/trailing spaces and replace multiple spaces with single space
  const result = lines
    .map((line) => {
      // Trim leading and trailing spaces, then replace multiple spaces with single space
      return line.trim().replace(/ +/g, " ");
    })
    .join("\n");

  editor.value = result;
  updateLineNumbers();
  showToast("Extra spaces removed");
}

function toggleAutoRefresh() {
  autoRefreshEnabled = autoRefreshToggle.checked;

  if (autoRefreshEnabled) {
    // Enable auto-refresh
    editor.addEventListener("input", renderCSV);
    showToast("Auto-refresh enabled");
  } else {
    // Disable auto-refresh
    editor.removeEventListener("input", renderCSV);
    showToast("Auto-refresh disabled");
  }
}

function openNativeFind() {
  // Focus on textarea and use browser's native find
  // First focus on the editor
  editor.focus();
  // Use the keyboard shortcut to open browser find
  // The browser will now search only in the focused textarea element
}

function openAdvancedFind() {
  // Focus on find input in the advanced find bar
  document.getElementById("findText").focus();
  document.getElementById("findText").select();
}

// Modern Find Bar Functions
function openModernFind() {
  modernFindBar.classList.add("show");
  modernFindInput.focus();
  modernFindInput.select();
}

function closeFindBar() {
  modernFindBar.classList.remove("show");
  modernFindMatches = [];
  modernFindCurrentIndex = -1;
  findCounter.textContent = "0/0";
  editor.focus();
}

function updateModernFind() {
  if (suppressModernFindInput) return;
  const searchText = modernFindInput.value;
  modernFindMatches = [];
  modernFindCurrentIndex = -1;

  if (searchText.length === 0) {
    findCounter.textContent = "0/0";
    return;
  }

  const text = editor.value;
  const regex = new RegExp(
    searchText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    "g",
  );
  let match;

  while ((match = regex.exec(text)) !== null) {
    modernFindMatches.push({
      start: match.index,
      end: match.index + searchText.length,
    });
  }

  if (modernFindMatches.length > 0) {
    modernFindCurrentIndex = 0;
    selectMatch(0);
    findCounter.textContent = `1/${modernFindMatches.length}`;
  } else {
    findCounter.textContent = "0/0";
  }
}

function setModernFindMatches(matches, label) {
  modernFindMatches = matches;
  modernFindCurrentIndex = matches.length ? 0 : -1;
  modernFindBar.classList.add("show");

  if (typeof label === "string") {
    suppressModernFindInput = true;
    modernFindInput.value = label;
    suppressModernFindInput = false;
  }

  if (matches.length > 0) {
    selectMatch(0);
    findCounter.textContent = `1/${matches.length}`;
  } else {
    findCounter.textContent = "0/0";
  }
}

const ZERO_WIDTH_REGEX = /[\u200B\u200C\u200D\u2060\uFEFF]/g;
const ZERO_WIDTH_TEST = /[\u200B\u200C\u200D\u2060\uFEFF]/;
const DEV_MATRA = "[\\u093E\\u093F\\u0940\\u0941\\u0942\\u0943\\u0944\\u0945\\u0946\\u0947\\u0948\\u0949\\u094A\\u094B\\u094C]";
const DUP_DEVANAGARI_MATRA_REGEX = new RegExp(`${DEV_MATRA}${DEV_MATRA}`, "g");
const DUP_DEVANAGARI_MATRA_TEST = new RegExp(`${DEV_MATRA}{2}`);

function openZeroWidthModal() {
  refreshZeroWidthReport();
  const modal = document.getElementById("zeroWidthModal");
  if (modal) modal.style.display = "block";
}

function closeZeroWidthModal() {
  const modal = document.getElementById("zeroWidthModal");
  if (modal) modal.style.display = "none";
}

function refreshZeroWidthReport() {
  const reportEl = document.getElementById("zwc-report");
  const correctionEl = document.getElementById("zwc-correction");
  const infoEl = document.getElementById("zwc-info");

  const lines = (editor.value || "").split("\n");
  const reportLines = [];
  let totalZeroWidth = 0;
  let totalDupMatra = 0;

  lines.forEach((line, i) => {
    const hasZeroWidth = ZERO_WIDTH_TEST.test(line);
    const hasDupMatra = DUP_DEVANAGARI_MATRA_TEST.test(line);
    if (hasZeroWidth || hasDupMatra) {
      const lineNumber = i + 1;
      const tags = [];
      if (hasZeroWidth) tags.push("ZW");
      if (hasDupMatra) tags.push("DM");
      reportLines.push(`[${tags.join("+")}] ${lineNumber}: ${line}`);
      const zwMatches = line.match(ZERO_WIDTH_REGEX);
      if (zwMatches) totalZeroWidth += zwMatches.length;
      const dmMatches = line.match(DUP_DEVANAGARI_MATRA_REGEX);
      if (dmMatches) totalDupMatra += dmMatches.length;
    }
  });

  const reportText = reportLines.join("\n");
  if (reportEl) reportEl.value = reportText;
  if (correctionEl) correctionEl.value = reportText;

  if (infoEl) {
    infoEl.textContent = `Lines flagged: ${reportLines.length}. ZW lines: ${reportLines.filter(l => l.startsWith("[ZW") || l.startsWith("[ZW+")).length}. DM lines: ${reportLines.filter(l => l.startsWith("[DM") || l.startsWith("[ZW+DM")).length}. ZW chars: ${totalZeroWidth}. Duplicate matras: ${totalDupMatra}.`;
  }
}

function applyZeroWidthCorrections() {
  const correctionEl = document.getElementById("zwc-correction");
  if (!correctionEl) return;

  const lines = (editor.value || "").split("\n");
  const updates = correctionEl.value.split("\n");
  let applied = 0;

  updates.forEach((entry) => {
    const match = entry.match(/^\s*(?:\[[^\]]+\]\s*)?(\d+)\s*:\s*(.*)$/);
    if (!match) return;
    const lineNumber = parseInt(match[1], 10);
    if (
      !Number.isFinite(lineNumber) ||
      lineNumber < 1 ||
      lineNumber > lines.length
    ) {
      return;
    }
    const newText = match[2];
    lines[lineNumber - 1] = newText;
    applied++;
  });

  editor.value = lines.join("\n");
  renderCSV();
  refreshZeroWidthReport();
  showToast(`Applied ${applied} line update(s)`);
}


function findNext2() {
  if (modernFindMatches.length === 0) return;
  modernFindCurrentIndex =
    (modernFindCurrentIndex + 1) % modernFindMatches.length;
  selectMatch(modernFindCurrentIndex);
  findCounter.textContent = `${modernFindCurrentIndex + 1}/${modernFindMatches.length}`;
}

function findPrevious() {
  if (modernFindMatches.length === 0) return;
  modernFindCurrentIndex =
    (modernFindCurrentIndex - 1 + modernFindMatches.length) %
    modernFindMatches.length;
  selectMatch(modernFindCurrentIndex);
  findCounter.textContent = `${modernFindCurrentIndex + 1}/${modernFindMatches.length}`;
}

function selectMatch(index) {
  const match = modernFindMatches[index];
  editor.focus();
  editor.setSelectionRange(match.start, match.end);

  // Scroll to match
  const beforeText = editor.value.substring(0, match.start);
  const lineNumber = beforeText.split("\n").length - 1;
  scrollEditorToLine(lineNumber);
}

// Blacklist Management Functions
function toggleBlacklistPanel() {
  const panel = document.getElementById("blacklistPanel");
  if (panel.style.display === "none") {
    panel.style.display = "block";
    updateBlacklistUI();
  } else {
    panel.style.display = "none";
  }
}

function updateBlacklistUI() {
  const content = document.getElementById("blacklistContent");
  content.innerHTML = "";

  if (csvData.length === 0) {
    content.innerHTML =
      "<p style='color:#999;font-size:12px;'>No data available</p>";
    return;
  }

  const headerRow = csvData[0];
  let hasBlacklist = false;

  headerRow.forEach((header, colIndex) => {
    const blacklistedValues = blacklist[colIndex] || [];
    if (blacklistedValues.length > 0) {
      hasBlacklist = true;
      const colSection = document.createElement("div");
      colSection.style.marginBottom = "10px";

      const colTitle = document.createElement("div");
      colTitle.style.fontWeight = "600";
      colTitle.style.fontSize = "12px";
      colTitle.style.marginBottom = "5px";
      colTitle.textContent = `${header} (${blacklistedValues.length} blacklisted)`;
      colSection.appendChild(colTitle);

      blacklistedValues.forEach((value) => {
        const item = document.createElement("div");
        item.className = "blacklist-item";

        const valueSpan = document.createElement("span");
        valueSpan.className = "blacklist-item-value";
        valueSpan.textContent = value;

        const removeBtn = document.createElement("button");
        removeBtn.className = "blacklist-remove-btn";
        removeBtn.textContent = "Remove";
        removeBtn.onclick = () => removeFromBlacklist(colIndex, value);

        item.appendChild(valueSpan);
        item.appendChild(removeBtn);
        colSection.appendChild(item);
      });

      content.appendChild(colSection);
    }
  });

  if (!hasBlacklist) {
    content.innerHTML =
      "<p style='color:#999;font-size:12px;'>No blacklisted items</p>";
  }
}

function addToBlacklist(columnIndex, value) {
  if (!blacklist[columnIndex]) {
    blacklist[columnIndex] = [];
  }
  if (!blacklist[columnIndex].includes(value)) {
    blacklist[columnIndex].push(value);
    saveBlacklist();
    updateFilterControls();
    applyFilters();
    updateBlacklistUI();
    showToast(`"${value}" blacklisted`);
  }
}

function removeFromBlacklist(columnIndex, value) {
  if (blacklist[columnIndex]) {
    blacklist[columnIndex] = blacklist[columnIndex].filter((v) => v !== value);
    if (blacklist[columnIndex].length === 0) {
      delete blacklist[columnIndex];
    }
    saveBlacklist();
    updateFilterControls();
    applyFilters();
    updateBlacklistUI();
    showToast(`"${value}" removed from blacklist`);
  }
}

function clearBlacklist() {
  blacklist = {};
  saveBlacklist();
  updateFilterControls();
  applyFilters();
  updateBlacklistUI();
  showToast("All blacklist items cleared");
}

function copyColumnToClipboard(colIndex) {
  // Get all values from the column (excluding header)
  const dataToUse = Object.keys(filters).length > 0 ? filteredData : csvData;
  const columnValues = dataToUse.slice(1).map((row) => row[colIndex] || "");

  // Join with newlines for multi-line clipboard
  const text = columnValues.join("\n");

  navigator.clipboard.writeText(text);
  showToast(`Column copied (${columnValues.length} rows)`);
}

let ncColumnIndex = null;
let ncOriginalLines = [];
let ncGroups = [];
let ncReplacements = {};
let ncTargetRowIndices = [];
const NC_ZERO_WIDTH_RE = /[\u200B\u200C\u200D\u2060\uFEFF]/g;
const NC_TOKEN_SEP_RE = /([\s\u200B\u200C\u200D\u2060\uFEFF]+)/;
const NC_DUP_COMBINING_MARK_RE = /(\p{M})\1+/gu;

function openNameCleanerForColumn(colIndex) {
  ncColumnIndex = colIndex;

  const visibleRows = getVisibleRows();
  ncTargetRowIndices = visibleRows.map((r) => r.actualIndex);

  const values = visibleRows
    .map((r) => r.row[colIndex])
    .filter((v) => v && v.trim() !== "");

  ncOriginalLines = values;
  ncReplacements = {};

  document.getElementById("nc-input").value = values.join("\n");
  document.getElementById("nc-groups").innerHTML = "";
  document.getElementById("nc-output").value = "";

  document.getElementById("nameCleanerModal").style.display = "block";
}
function closeNameCleaner() {
  document.getElementById("nameCleanerModal").style.display = "none";
  ncColumnIndex = null;
  ncTargetRowIndices = [];
}
function ncNormalize(name) {
  return name
    .normalize("NFC")
    .replace(NC_ZERO_WIDTH_RE, "")
    .replace(NC_DUP_COMBINING_MARK_RE, (_m, mark) => mark)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]/gu, "")
    .trim();
}

function applyTheme(theme) {
  const nextTheme = theme === "dark" ? "dark" : "light";
  document.body.dataset.theme = nextTheme;
  if (themeToggle) themeToggle.checked = nextTheme === "dark";
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
}

function loadTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY);
  const prefersDark = window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(saved || (prefersDark ? "dark" : "light"));
}

function toggleTheme() {
  const current = document.body.dataset.theme === "dark" ? "dark" : "light";
  applyTheme(current === "dark" ? "light" : "dark");
}
function ncSimilarity(a, b) {
  if (!a || !b) return 0;
  const dp = Array.from({ length: b.length + 1 }, () => []);

  for (let i = 0; i <= b.length; i++) dp[i][0] = i;
  for (let j = 0; j <= a.length; j++) dp[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      dp[i][j] =
        b[i - 1] === a[j - 1]
          ? dp[i - 1][j - 1]
          : Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + 1);
    }
  }

  const dist = dp[b.length][a.length];
  return (1 - dist / Math.max(a.length, b.length)) * 100;
}

function ncEscapeCss(value) {
  if (window.CSS && typeof CSS.escape === "function") return CSS.escape(value);
  return String(value).replace(/["\\]/g, "\\$&");
}

function ncLoadSavedMappings() {
  const STORAGE_KEY = "nameCleanerReplacements";
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return {};

    const map = {};
    parsed.forEach(({ correct_name, incorrect_names }) => {
      if (!correct_name || !Array.isArray(incorrect_names)) return;
      const key = ncNormalize(correct_name);
      if (!key) return;
      map[key] = {
        correctName: correct_name,
        incorrectSet: new Set(
          incorrect_names.map((n) => ncNormalize(n)).filter(Boolean),
        ),
      };
    });
    return map;
  } catch {
    return {};
  }
}

function ncAddItemToZone(zone, dragged, zones, pool) {
  if (!dragged) return;
  const itemsEl = zone.querySelector(".nc-correct-items");
  if (!itemsEl) return;
  if (Array.from(itemsEl.children).some((el) => el.dataset.name === dragged)) {
    return;
  }

  const item = document.createElement("span");
  item.dataset.name = dragged;
  item.innerHTML = `
      ${dragged}
      <button class="nc-remove-item" title="Remove">X</button>
    `;
  const removeBtn = item.querySelector(".nc-remove-item");
  removeBtn.onclick = () => {
    item.remove();
    const poolEl = document.getElementById(zone.dataset.poolId);
    if (!poolEl) return;
    if (poolEl.querySelector(`.nc-name-chip[data-name="${ncEscapeCss(dragged)}"]`)) return;
    const chip = document.createElement("span");
    chip.className = "nc-name-chip";
    chip.textContent = dragged;
    chip.draggable = true;
    chip.dataset.name = dragged;
    chip.ondragstart = (ev) => {
      ev.dataTransfer.setData("text/plain", dragged);
    };
    chip.onclick = () => ncCreateCorrectZone(dragged, chip, zones, poolEl);
    poolEl.appendChild(chip);
  };
  itemsEl.appendChild(item);
}
async function ncGroupSimilarLocal(names, threshold = 80) {
  const norm = names.map(ncNormalize);
  const parent = names.map((_, i) => i);

  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const CHUNK = 50; // tune this if needed

  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      if (ncSimilarity(norm[i], norm[j]) >= threshold) {
        union(i, j);
      }
    }

    // let browser breathe every CHUNK rows
    if (i % CHUNK === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const map = new Map();
  names.forEach((n, i) => {
    const r = find(i);
    if (!map.has(r)) map.set(r, []);
    if (!map.get(r).includes(n)) {
      map.get(r).push(n);
    }
  });

  return Array.from(map.values()).filter((g) => g.length > 1);
}

async function ncGroupSimilar(names, threshold = 80) {
  try {
    return await workerRequest("groupSimilar", { names, threshold });
  } catch {
    return await ncGroupSimilarLocal(names, threshold);
  }
}

async function ncProcess() {
  CleanershowLoading();
  ncReplacements = {};
  const savedMappings = ncLoadSavedMappings();
  const names = document
    .getElementById("nc-input")
    .value.split("\n")
    .map((v) => v.trim())
    .filter(Boolean);

  ncGroups = await ncGroupSimilar(names);
  CleanerhideLoading();
  const container = document.getElementById("nc-groups");
  container.innerHTML = "";

  ncGroups.forEach((group, gi) => {
    const div = document.createElement("div");
    div.className = "nc-group";

    div.innerHTML = `
      <div class="nc-group-title">Group ${gi + 1}</div>
      <div class="nc-name-pool" id="nc-pool-${gi}"></div>
      <div id="nc-zones-${gi}"></div>
    `;

    const pool = div.querySelector(`#nc-pool-${gi}`);
    const zones = div.querySelector(`#nc-zones-${gi}`);

    group.forEach((name) => {
      const chip = document.createElement("span");
      chip.className = "nc-name-chip";
      chip.textContent = name;
      chip.draggable = true;
      chip.dataset.name = name;

      chip.ondragstart = (e) => {
        e.dataTransfer.setData("text/plain", name);
      };

      chip.onclick = () => ncCreateCorrectZone(name, chip, zones, pool);

      pool.appendChild(chip);
    });

    const match = group.find((n) => savedMappings[ncNormalize(n)]);
    if (match) {
      const chip = pool.querySelector(
        `.nc-name-chip[data-name="${ncEscapeCss(match)}"]`,
      );
      const zone = ncCreateCorrectZone(match, chip, zones, pool);
      const saved = savedMappings[ncNormalize(match)];
      if (zone && saved && saved.incorrectSet) {
        group.forEach((name) => {
          if (name === match) return;
          if (!saved.incorrectSet.has(ncNormalize(name))) return;
          const otherChip = pool.querySelector(
            `.nc-name-chip[data-name="${ncEscapeCss(name)}"]`,
          );
          if (otherChip) otherChip.remove();
          ncAddItemToZone(zone, name, zones, pool);
        });
      }
    }

    container.appendChild(div);
  });
}

function ncCreateCorrectZone(name, chip, zones, pool) {
  if (zones.querySelector(`[data-correct="${name}"]`)) return;

  if (chip) chip.remove();

  const zone = document.createElement("div");
  zone.className = "nc-correct-zone";
  zone.dataset.correct = name;
  zone.dataset.poolId = pool.id;
  zone.dataset.original = name;

  zone.innerHTML = `
    <div class="nc-correct-title" contenteditable="true">${name}</div>
    <div class="nc-correct-items"></div>
  `;

  const titleEl = zone.querySelector(".nc-correct-title");
  if (titleEl) {
    titleEl.addEventListener("blur", () => {
      const newName = titleEl.textContent.trim();
      const originalName = zone.dataset.original || "";
      if (!newName || newName === originalName) return;

      // Keep the original name as an incorrect alias for the new correct name.
      ncAddItemToZone(zone, originalName, zones, pool);
      zone.dataset.correct = newName;
      zone.dataset.original = newName;
    });
  }

  zone.ondragover = (e) => e.preventDefault();
  zone.ondrop = (e) => {
    const dragged = e.dataTransfer.getData("text/plain");
    if (!dragged || dragged === name) return;

    const draggedEl = document.querySelector(
      `.nc-name-chip[data-name="${dragged}"]`,
    );
    if (draggedEl) draggedEl.remove();

    ncAddItemToZone(zone, dragged, zones, pool);
  };

  zones.appendChild(zone);
  return zone;
}

function ncApply() {
  if (ncColumnIndex === null) return;

  const replaceMap = {};
  document.querySelectorAll(".nc-correct-zone").forEach((zone) => {
    const titleEl = zone.querySelector(".nc-correct-title");
    const correctName = titleEl ? titleEl.textContent.trim() : "";
    if (!correctName) return;

    zone.querySelectorAll(".nc-correct-items span").forEach((item) => {
      const original = item.dataset.name || item.textContent;
      if (!original) return;
      replaceMap[ncNormalize(original)] = correctName;
    });
  });
  ncExportMappingJSON();

  csvData.forEach((row, i) => {
    if (i === 0) return;
    if (ncTargetRowIndices.length > 0 && !ncTargetRowIndices.includes(i)) {
      return;
    }
    const val = row[ncColumnIndex];
    if (!val) return;

    const key = ncNormalize(val);
    if (replaceMap[key]) {
      row[ncColumnIndex] = replaceMap[key];
    }
  });

  editor.value = csvData.map((r) => r.join(", ")).join("\n");
  renderCSV();
  // ncExportMapping(replaceMap);
  closeNameCleaner();
  showToast("Column cleaned successfully");
}

function ncResetGroups() {
  ncGroups = [];
  ncReplacements = {};
  const container = document.getElementById("nc-groups");
  if (container) container.innerHTML = "";
  const output = document.getElementById("nc-output");
  if (output) output.value = "";
}

function ncExportMappingJSON() {
  const STORAGE_KEY = "nameCleanerReplacements";

  // Read existing data from localStorage
  let existing = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) existing = JSON.parse(raw);
  } catch (e) {
    existing = [];
  }

  // Convert existing array to a map for easy merging
  const map = {};
  existing.forEach(item => {
    if (!item.correct_name) return;
    map[item.correct_name] = new Set(item.incorrect_names || []);
  });

  // Collect current UI data
  document.querySelectorAll(".nc-correct-zone").forEach(zone => {
    const titleEl = zone.querySelector(".nc-correct-title");
    const correctName = titleEl ? titleEl.textContent.trim() : "";
    if (!correctName) return;

    if (!map[correctName]) {
      map[correctName] = new Set();
    }

    zone.querySelectorAll(".nc-correct-items span").forEach(item => {
      const original = item.dataset.name || item.textContent.trim();
      if (original) {
        map[correctName].add(original);
      }
    });
  });

  // Convert map back to array
  const result = Object.entries(map).map(([correct_name, set]) => ({
    correct_name,
    incorrect_names: Array.from(set),
  }));

  if (result.length === 0) return;

  // Save back to localStorage
  localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
}

function openNameMappingManager() {
  const modal = document.getElementById("mappingManagerModal");
  if (!modal) return;
  nmRenderMappings(nmLoadMappingsArray());
  modal.style.display = "block";
}

function closeNameMappingManager() {
  const modal = document.getElementById("mappingManagerModal");
  if (!modal) return;
  modal.style.display = "none";
}

function nmLoadMappingsArray() {
  const STORAGE_KEY = "nameCleanerReplacements";
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function nmRenderMappings(mappings) {
  const list = document.getElementById("nm-list");
  if (!list) return;
  list.innerHTML = "";

  if (!Array.isArray(mappings) || mappings.length === 0) {
    nmAddMapping();
    return;
  }

  mappings.forEach((m) => {
    const row = document.createElement("div");
    row.className = "nm-row";

    row.innerHTML = `
      <div>
        <div class="nm-label">Correct name</div>
        <input class="nm-input" type="text" value="">
      </div>
      <div>
        <div class="nm-label">Incorrect names (one per line)</div>
        <textarea class="nm-textarea"></textarea>
      </div>
      <div>
        <div class="nm-label">&nbsp;</div>
        <button class="nm-delete" type="button">Delete</button>
      </div>
    `;

    const input = row.querySelector(".nm-input");
    if (input) input.value = m.correct_name || "";
    const textarea = row.querySelector(".nm-textarea");
    if (textarea) {
      textarea.value = Array.isArray(m.incorrect_names)
        ? m.incorrect_names.join("\n")
        : "";
    }

    const delBtn = row.querySelector(".nm-delete");
    delBtn.onclick = () => row.remove();

    list.appendChild(row);
  });

  nmApplySearch();
}

function nmAddMapping() {
  const list = document.getElementById("nm-list");
  if (!list) return;
  const row = document.createElement("div");
  row.className = "nm-row";
  row.innerHTML = `
    <div>
      <div class="nm-label">Correct name</div>
      <input class="nm-input" type="text" value="">
    </div>
    <div>
      <div class="nm-label">Incorrect names (one per line)</div>
      <textarea class="nm-textarea"></textarea>
    </div>
    <div>
      <div class="nm-label">&nbsp;</div>
      <button class="nm-delete" type="button">Delete</button>
    </div>
  `;
  const delBtn = row.querySelector(".nm-delete");
  delBtn.onclick = () => row.remove();
  list.prepend(row);
  nmApplySearch();
}

function nmSortMappings() {
  const mappings = nmCollectMappings();
  if (!mappings.length) {
    showToast("No mappings to sort");
    return;
  }

  mappings.forEach((m) => {
    if (!Array.isArray(m.incorrect_names)) return;
    m.incorrect_names = m.incorrect_names
      .map((n) => n.trim())
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  });

  mappings.sort((a, b) =>
    a.correct_name.localeCompare(b.correct_name, undefined, {
      sensitivity: "base",
    }),
  );

  nmRenderMappings(mappings);
  showToast("Mappings sorted A-Z");
}

function nmFixIncorrectNames() {
  const mappings = nmCollectMappings();
  if (!mappings.length) {
    showToast("No mappings to fix");
    return;
  }

  const issues = [];
  const correctMap = new Map();

  mappings.forEach((m, index) => {
    const correctNorm = ncNormalize(m.correct_name);
    if (correctNorm) {
      if (!correctMap.has(correctNorm)) correctMap.set(correctNorm, []);
      correctMap.get(correctNorm).push({ index, name: m.correct_name });
    }
  });

  mappings.forEach((m, index) => {
    const correctNorm = ncNormalize(m.correct_name);
    const seen = new Set();
    const duplicates = [];

    (m.incorrect_names || []).forEach((name) => {
      const trimmed = name.trim();
      const norm = ncNormalize(trimmed);
      if (!norm) return;
      if (seen.has(norm)) {
        duplicates.push(trimmed);
      } else {
        seen.add(norm);
      }
      if (correctNorm && norm === correctNorm) return;

      const correctHits = correctMap.get(norm) || [];
      const otherGroupCorrects = correctHits
        .filter((c) => c.index !== index)
        .map((c) => c.name);
      if (otherGroupCorrects.length > 0) {
        issues.push(
          `"${trimmed}" is incorrect under "${m.correct_name}" but is a correct name in: ${Array.from(
            new Set(otherGroupCorrects),
          ).join(", ")}`,
        );
      }
    });

    if (duplicates.length > 0) {
      issues.push(
        `Duplicate incorrect entries in "${m.correct_name}": ${duplicates.join(
          ", ",
        )}`,
      );
    }
  });

  nmShowIssues(issues);
}

function nmShowIssues(issues) {
  const box = document.getElementById("nm-issues");
  if (!box) return;
  if (!issues.length) {
    box.style.display = "none";
    showToast("No issues found");
    return;
  }

  const items = issues.map((i) => `<div class="nm-issues-item">${i}</div>`);
  box.innerHTML = `
    <div class="nm-issues-title">Issues found (${issues.length})</div>
    ${items.join("")}
  `;
  box.style.display = "block";
  showToast("Issues listed above");
}

function nmCollectMappings() {
  const list = document.getElementById("nm-list");
  if (!list) return [];
  const rows = Array.from(list.querySelectorAll(".nm-row"));
  const result = [];

  rows.forEach((row) => {
    const correctInput = row.querySelector(".nm-input");
    const incorrectArea = row.querySelector(".nm-textarea");
    const correct = correctInput ? correctInput.value.trim() : "";
    if (!correct) return;
    const rawIncorrect = incorrectArea ? incorrectArea.value : "";
    const incorrect = rawIncorrect
      .split(/\n|,/)
      .map((v) => v.trim())
      .filter(Boolean);
    const deduped = Array.from(new Set(incorrect));
    result.push({
      correct_name: correct,
      incorrect_names: deduped,
    });
  });

  return result;
}

function nmSaveMappings() {
  const STORAGE_KEY = "nameCleanerReplacements";
  const result = nmCollectMappings();
  if (result.length === 0) {
    localStorage.removeItem(STORAGE_KEY);
    showToast("Name mappings cleared");
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
  showToast("Name mappings saved");
}

function nmReloadMappings() {
  nmRenderMappings(nmLoadMappingsArray());
}

function nmExportMappings() {
  const mappings = nmCollectMappings();
  if (mappings.length === 0) {
    showToast("No mappings to export");
    return;
  }
  const dataStr =
    "data:text/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify(mappings, null, 2));
  const dlAnchor = document.createElement("a");
  dlAnchor.setAttribute("href", dataStr);
  dlAnchor.setAttribute("download", "name_mappings.json");
  document.body.appendChild(dlAnchor);
  dlAnchor.click();
  dlAnchor.remove();
  showToast("Name mappings exported");
}

function nmSplitAliases(raw) {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v || "").trim()).filter(Boolean);
  }
  if (raw === undefined || raw === null) return [];
  return String(raw)
    .split(/\r?\n|,|;|\|/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function nmNormalizeImportedMappings(input) {
  const map = new Map();

  const upsert = (correctRaw, incorrectRaw) => {
    const correct = String(correctRaw || "").trim();
    if (!correct) return;
    if (!map.has(correct)) map.set(correct, new Set());
    const bucket = map.get(correct);
    nmSplitAliases(incorrectRaw).forEach((alias) => {
      if (alias && alias !== correct) bucket.add(alias);
    });
  };

  if (Array.isArray(input)) {
    input.forEach((item) => {
      if (Array.isArray(item)) {
        if (!item.length) return;
        upsert(item[0], item.slice(1));
        return;
      }
      if (!item || typeof item !== "object") return;
      upsert(
        item.correct_name ?? item.correctName ?? item.correct ?? item["Correct name"],
        item.incorrect_names ?? item.incorrectNames ?? item.incorrect ?? item.aliases ?? item["Incorrect names"],
      );
    });
  } else if (input && typeof input === "object") {
    Object.entries(input).forEach(([correct, incorrect]) => upsert(correct, incorrect));
  }

  return Array.from(map.entries()).map(([correct_name, set]) => ({
    correct_name,
    incorrect_names: Array.from(set),
  }));
}

function nmParseMappingsFromCsvText(content) {
  const rows = String(content || "")
    .split(/\r?\n/)
    .map((line) => line.split(",").map((cell) => cell.trim()))
    .filter((row) => row.some(Boolean));

  if (!rows.length) return [];

  const header = rows[0].map((h) => h.toLowerCase());
  const correctIdx = header.findIndex((h) => h.includes("correct"));
  const incorrectIdx = header.findIndex((h) => h.includes("incorrect") || h.includes("alias"));
  const hasHeader = correctIdx >= 0 || incorrectIdx >= 0;

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const mapped = dataRows.map((row) => ({
    correct_name: correctIdx >= 0 ? row[correctIdx] : row[0],
    incorrect_names: incorrectIdx >= 0 ? row[incorrectIdx] : row.slice(1),
  }));

  return nmNormalizeImportedMappings(mapped);
}

function nmImportMappings(event) {
  const file = event && event.target && event.target.files
    ? event.target.files[0]
    : null;

  if (!file) {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = ".json,.csv,.txt,.xlsx,.xls,.xlsm,.xlsb";
    picker.addEventListener("change", nmImportMappings, { once: true });
    picker.click();
    return;
  }

  const resetTarget = () => {
    if (event && event.target) event.target.value = "";
  };

  const ext = (file.name.split(".").pop() || "").toLowerCase();

  if (window.electronAPI && typeof window.electronAPI.importNameMappingsFile === "function" && file.path) {
    window.electronAPI.importNameMappingsFile(file.path)
      .then((result) => {
        if (!result || !result.success) {
          showToast(result && result.error ? result.error : "Error importing mapping file");
          return;
        }
        const normalized = nmNormalizeImportedMappings(result.mappings);
        if (!normalized.length) {
          showToast("No valid mappings found");
          return;
        }
        nmRenderMappings(normalized);
        showToast("Name mappings imported");
      })
      .catch(() => {
        showToast("Error importing mapping file");
      })
      .finally(resetTarget);
    return;
  }

  if (["xlsx", "xls", "xlsm", "xlsb"].includes(ext)) {
    showToast("Excel mapping import is available in Electron app");
    resetTarget();
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const content = e && e.target ? e.target.result : "";
      let normalized = [];
      if (ext === "json") {
        normalized = nmNormalizeImportedMappings(JSON.parse(content));
      } else {
        normalized = nmParseMappingsFromCsvText(content);
      }
      if (!normalized.length) {
        showToast("Invalid mapping file format");
        return;
      }
      nmRenderMappings(normalized);
      showToast("Name mappings imported");
    } catch {
      showToast("Error reading mapping file");
    } finally {
      resetTarget();
    }
  };

  reader.onerror = () => {
    showToast("Error reading mapping file");
    resetTarget();
  };

  reader.readAsText(file);
}




function nmApplySearch() {
  const input = document.getElementById("nm-search-input");
  const query = input ? input.value.trim().toLowerCase() : "";
  const list = document.getElementById("nm-list");
  if (!list) return;
  const rows = Array.from(list.querySelectorAll(".nm-row"));

  if (!query) {
    rows.forEach((row) => (row.style.display = ""));
    return;
  }

  rows.forEach((row) => {
    const correctInput = row.querySelector(".nm-input");
    const incorrectArea = row.querySelector(".nm-textarea");
    const correct = correctInput ? correctInput.value.toLowerCase() : "";
    const incorrect = incorrectArea ? incorrectArea.value.toLowerCase() : "";
    const matches = correct.includes(query) || incorrect.includes(query);
    row.style.display = matches ? "" : "none";
  });
}

function nmClearSearch() {
  const input = document.getElementById("nm-search-input");
  if (input) input.value = "";
  nmApplySearch();
}

async function autorepairnames() {
  showLoading();

  const STORAGE_KEY = "nameCleanerReplacements";

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    showToast("No saved name mappings found");
    hideLoading();
    return;
  }

  let mappings;
  try {
    mappings = JSON.parse(raw);
  } catch {
    showToast("Invalid name mapping data");
    hideLoading();
    return;
  }

  if (!Array.isArray(mappings) || mappings.length === 0) {
    showToast("No valid name mappings");
    hideLoading();
    return;
  }

  let replaceCount = 0;
  try {
    const result = await workerRequest("autoRepair", {
      csvData,
      mappings,
    });
    if (result && Array.isArray(result.csvData)) {
      csvData = result.csvData;
    }
    replaceCount = result && result.replaceCount ? result.replaceCount : 0;
  } catch {
    // Build normalized lookup: incorrect -> correct
    const lookup = {};
    const inlinePairs = [];
    mappings.forEach(({ correct_name, incorrect_names }) => {
      if (!correct_name || !Array.isArray(incorrect_names)) return;
      const correctRaw = String(correct_name).normalize("NFC");

      incorrect_names.forEach((name) => {
        const key = ncNormalize(name);
        if (key) lookup[key] = correct_name;
        const incorrectRaw = String(name).normalize("NFC");
        if (incorrectRaw) {
          inlinePairs.push([incorrectRaw, correctRaw]);
        }
      });
    });

    csvData.forEach((row, rowIndex) => {
      if (rowIndex === 0) return; // skip header

      row.forEach((cell, colIndex) => {
        if (!cell) return;
        const key = ncNormalize(cell);
        if (lookup[key]) {
          row[colIndex] = lookup[key];
          replaceCount++;
          return;
        }

        const cellNfc = String(cell).normalize("NFC");
        let nextCell = cellNfc;
        let changed = false;

        inlinePairs.forEach(([incorrectRaw, correctRaw]) => {
          if (!incorrectRaw || incorrectRaw === correctRaw) return;
          if (!nextCell.includes(incorrectRaw)) return;

          // Skip replacements inside tokens that already equal the correct word.
          const parts = nextCell.split(NC_TOKEN_SEP_RE);
          let changedLocal = false;
          const updated = parts.map((part) => {
            if (NC_TOKEN_SEP_RE.test(part)) return part;
            const stripped = part.replace(
              /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,
              "",
            );
            if (stripped === correctRaw) return part;
            if (correctRaw.includes(incorrectRaw) && stripped.includes(correctRaw)) {
              return part;
            }
            const replaced = part.split(incorrectRaw).join(correctRaw);
            if (replaced !== part) changedLocal = true;
            return replaced;
          });

          if (changedLocal) {
            nextCell = updated.join("");
            changed = true;
          }
        });

        if (changed && nextCell !== cell) {
          row[colIndex] = nextCell;
          replaceCount++;
        }
      });
    });
  }

  if (replaceCount === 0) {
    showToast("No names needed repair");
    hideLoading();
    return;
  }

  editor.value = csvData.map((r) => r.join(", ")).join("\n");
  renderCSV();
  hideLoading();
  requestAnimationFrame(() => {
    showToast(`Auto-repaired ${replaceCount} values`);
  });
  if (findText) {
    findText.focus();
  } else {
    editor.focus();
  }
  return;
}

