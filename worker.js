function normalizeName(name) {
  return String(name)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}]/gu, "")
    .trim();
}

function similarity(a, b) {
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

function groupSimilar(names, threshold) {
  const norm = names.map(normalizeName);
  const parent = names.map((_, i) => i);

  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      if (similarity(norm[i], norm[j]) >= threshold) {
        union(i, j);
      }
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

function replaceAllText(text, find, replace) {
  if (!find) return { text, count: 0 };
  const parts = text.split(find);
  return { text: parts.join(replace), count: parts.length - 1 };
}

function autoRepair(csvData, mappings) {
  const lookup = {};
  const inlinePairs = [];
  mappings.forEach(({ correct_name, incorrect_names }) => {
    if (!correct_name || !Array.isArray(incorrect_names)) return;
    const correctRaw = String(correct_name).normalize("NFC");
    incorrect_names.forEach((name) => {
      const key = normalizeName(name);
      if (key) lookup[key] = correct_name;
      const incorrectRaw = String(name).normalize("NFC");
      if (incorrectRaw) {
        inlinePairs.push([incorrectRaw, correctRaw]);
      }
    });
  });

  let replaceCount = 0;

  csvData.forEach((row, rowIndex) => {
    if (rowIndex === 0) return;
    row.forEach((cell, colIndex) => {
      if (!cell) return;
      const key = normalizeName(cell);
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

        const incorrectLen = incorrectRaw.length;
        const correctLen = correctRaw.length;
        let idx = 0;
        let out = "";
        let changedLocal = false;

        while (idx < nextCell.length) {
          const found = nextCell.indexOf(incorrectRaw, idx);
          if (found === -1) {
            out += nextCell.slice(idx);
            break;
          }

          out += nextCell.slice(idx, found);

          let shouldReplace = true;
          if (correctLen >= incorrectLen) {
            const candidate = nextCell.slice(found, found + correctLen);
            if (candidate === correctRaw) {
              shouldReplace = false;
            }
          }

          if (shouldReplace) {
            out += correctRaw;
            changedLocal = true;
          } else {
            out += nextCell.slice(found, found + incorrectLen);
          }

          idx = found + incorrectLen;
        }

        if (changedLocal) {
          nextCell = out;
          changed = true;
        }
      });

      if (changed && nextCell !== cell) {
        row[colIndex] = nextCell;
        replaceCount++;
      }
    });
  });

  return { csvData, replaceCount };
}

self.onmessage = (e) => {
  const { id, type, payload } = e.data || {};
  try {
    if (!id || !type) return;

    if (type === "groupSimilar") {
      const names = payload && Array.isArray(payload.names)
        ? payload.names
        : [];
      const threshold = payload && Number.isFinite(payload.threshold)
        ? payload.threshold
        : 80;
      const groups = groupSimilar(names, threshold);
      self.postMessage({ id, ok: true, result: groups });
      return;
    }

    if (type === "replaceAll") {
      const text = payload && typeof payload.text === "string" ? payload.text : "";
      const find = payload && typeof payload.find === "string" ? payload.find : "";
      const replace = payload && typeof payload.replace === "string"
        ? payload.replace
        : "";
      const result = replaceAllText(text, find, replace);
      self.postMessage({ id, ok: true, result });
      return;
    }

    if (type === "autoRepair") {
      const csvData = payload && Array.isArray(payload.csvData)
        ? payload.csvData
        : [];
      const mappings = payload && Array.isArray(payload.mappings)
        ? payload.mappings
        : [];
      const result = autoRepair(csvData, mappings);
      self.postMessage({ id, ok: true, result });
      return;
    }

    self.postMessage({ id, ok: false, error: "Unknown worker task" });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err.message || String(err) });
  }
};
