// Office Phase 1 (JD35): table data layer — refs, validation, money
// sums, Markdown upgrade + exports. Formula engine is officeTableX.js;
// render is officeTableY.js. Money sums in integer cents (R3): 0.1 +
// 0.2 is exactly 0.3. No inner markup, no fetch, no eval, no window object.
function officeRefName(c, r) { return String.fromCharCode(65 + c) + (r + 1); }
function officeCellRef(s) {
  var m = /^([A-H])([1-9][0-9]*)$/.exec(s || "");
  if (!m) return null;
  return { c: m[1].charCodeAt(0) - 65, r: parseInt(m[2], 10) - 1 };
}
function officeRound6(v) { return Math.round(v * 1000000) / 1000000; }
function officeMoneySum(vals) {
  return vals.reduce(function (a, v) { return a + Math.round(v * 100); }, 0) / 100;
}
function officeTableNew(title, cols, rows) {
  return { title: String(title || "").slice(0, 200), cols: (cols || []).slice(0, 8),
    rows: (rows || []).slice(0, 50), totals: false, sortCol: null, sortDir: 1 };
}
function officeTableCell(v, f) { return { v: (v === undefined || v === null) ? "" : v, f: f || null }; }
function officeTableValidSpec(s) {
  if (!s || typeof s !== "object" || typeof s.title !== "string" || s.title.length > 200) return false;
  if (!Array.isArray(s.cols) || s.cols.length < 1 || s.cols.length > 8) return false;
  if (!Array.isArray(s.rows) || s.rows.length < 2 || s.rows.length > 50) return false;
  for (var i = 0; i < s.rows.length; i++) {
    if (!Array.isArray(s.rows[i]) || s.rows[i].length !== s.cols.length) return false;
    for (var j = 0; j < s.rows[i].length; j++) { var c = s.rows[i][j];
      if (!c || typeof c.v !== "string" && typeof c.v !== "number" || c.f !== null && typeof c.f !== "string") return false; }
  }
  return true;
}
function officeTableGet(data, c, r) {
  if (!data || !data.rows || r < 0 || r >= data.rows.length) return null;
  if (c < 0 || c >= data.cols.length) return null;
  return data.rows[r][c];
}
function officeTableNum(cell) {
  if (!cell) return null;
  var v = (typeof cell.v === "number") ? cell.v : parseFloat(String(cell.v).replace(",", "."));
  return isNaN(v) ? null : v;
}
// One shared row extraction for all exports: header names + cell text.
function officeTableRows(art) {
  var out = [], data = art.data;
  for (var r = 0; r < data.rows.length; r++) {
    var row = [];
    for (var c = 0; c < data.cols.length; c++) {
      var cell = data.rows[r][c];
      row.push(r === 0 ? String((data.cols[c] && data.cols[c].name) || cell.v || "") : String(cell.f || cell.v || ""));
    }
    out.push(row);
  }
  return out;
}
function officeTableCsvCell(s) {
  if (s.indexOf(",") !== -1 || s.indexOf("\"") !== -1 || s.indexOf("\n") !== -1) return "\"" + s.replace(/"/g, "\"\"") + "\"";
  return s;
}
function officeTableToCsv(art) {
  return officeTableRows(art).map(function (row) { return row.map(officeTableCsvCell).join(","); }).join("\n");
}
function officeTableToTsv(art) {
  return officeTableRows(art).map(function (row) { return row.join("\t"); }).join("\n");
}
function officeTableToMd(art) {
  var out = "", rows = officeTableRows(art);
  for (var r = 0; r < rows.length; r++) {
    out += "| " + rows[r].join(" | ") + " |\n";
    if (r === 0) out += "|" + rows[0].map(function () { return "---"; }).join("|") + "|\n";
  }
  return out;
}
function officeTableTotalsRow(data) {
  var tr = document.createElement("tr"), sums = officeTableTotals(data);
  for (var k = 0; k < data.cols.length; k++) {
    var td = document.createElement("td");
    td.textContent = (k === 0) ? "مجموع" : (sums[k] === null ? "" : String(sums[k]));
    tr.appendChild(td);
  }
  return tr;
}
// «ژوندی کړه» upgrade: a static Markdown table becomes a living table.
function officeTableFromMd(text) {
  var rows = [], lines = String(text || "").split("\n");
  for (var i = 0; i < lines.length; i++) {
    var ln = lines[i].trim();
    if (ln.indexOf("|") !== 0) continue;
    var cells = ln.replace(/^\||\|$/g, "").split("|").map(function (x) { return x.trim(); });
    if (cells.length < 2) continue;
    if (/^[\s:\-]+$/.test(cells.join(""))) continue;
    rows.push(cells);
  }
  if (rows.length < 2) return null;
  var cols = rows[0].map(function (h) { return { name: h, type: "text" }; });
  var data = officeTableNew("", cols, []);
  for (var r = 0; r < rows.length; r++) {
    var row = [];
    for (var c = 0; c < cols.length; c++) row.push(officeTableCell(rows[r][c] || ""));
    data.rows.push(row);
  }
  return data;
}
