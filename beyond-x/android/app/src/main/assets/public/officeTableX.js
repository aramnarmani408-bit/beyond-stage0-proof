// Office Phase 1 (JD35): table formula engine + operations.
// =SUM/=AVG/=COUNT/=MIN/=MAX + cell refs + arithmetic via safe
// laeEval — never dynamic evaluation. IF + comparisons are v1.1, NOT v1. A bad
// formula returns an error code — the cell shows its formula +
// «نه شو حسابېدای», never a fake number. Data layer officeTable.js;
// render officeTableY.js. No inner markup, no fetch, no eval, no window object.
function officeRangeVals(data, a, b, visited) {
  var vals = [], r, c, cell, n;
  for (r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
    for (c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) {
      cell = officeTableGet(data, c, r);
      if (!cell) return { err: "badref" };
      if (cell.f) { var sub = officeFormulaCell(cell, officeRefName(c, r), data, visited); if (sub.err) return sub; n = sub.v; }
      else n = officeTableNum(cell);
      if (n !== null) vals.push(n);
    }
  }
  return { vals: vals };
}
function officeFormula(f, data, visited) {
  if (typeof f !== "string" || f.charAt(0) !== "=") return { err: "invalid" };
  var m = /^=(SUM|AVG|COUNT|MIN|MAX)\(([A-H][1-9][0-9]*):([A-H][1-9][0-9]*)\)$/.exec(f);
  if (m) {
    var a = officeCellRef(m[2]), b = officeCellRef(m[3]);
    if (!a || !b) return { err: "badref" };
    var res = officeRangeVals(data, a, b, visited);
    if (res.err) return res;
    var vals = res.vals;
    if (m[1] === "COUNT") return { v: vals.length };
    if (!vals.length) return { err: "nonum" };
    var sum = vals.reduce(function (x, y) { return x + y; }, 0), money = false;
    for (var k = 0; k < data.cols.length; k++) if (data.cols[k].type === "money") money = true;
    if (m[1] === "SUM") return { v: money ? officeMoneySum(vals) : officeRound6(sum) };
    if (m[1] === "AVG") return { v: officeRound6(sum / vals.length) };
    return { v: m[1] === "MIN" ? Math.min.apply(null, vals) : Math.max.apply(null, vals) };
  }
  // Arithmetic with cell refs: substitute refs, then laeEval.
  if (typeof laeEval !== "function") return { err: "invalid" };
  var bad = null;
  var sub2 = f.slice(1).replace(/[A-H][1-9][0-9]*/g, function (ref) {
    var rc = officeCellRef(ref);
    if (!rc) { bad = "badref"; return "0"; }
    var cl = officeTableGet(data, rc.c, rc.r);
    if (!cl) { bad = "badref"; return "0"; }
    if (cl.f) { var sv = officeFormulaCell(cl, ref, data, visited); if (sv.err) { bad = sv.err; return "0"; } return String(sv.v); }
    var n = officeTableNum(cl);
    if (n === null) { bad = "nonum"; return "0"; }
    return String(n);
  });
  if (bad) return { err: bad };
  var out = laeEval(sub2);
  return (out === null) ? { err: "invalid" } : { v: out };
}
// visited keys are ref NAMES (A1, B2...), not objects — objects would
// all stringify to the same key and break circular detection.
function officeFormulaCell(cell, ref, data, visited) {
  visited = visited || {};
  if (visited[ref]) return { err: "circular" };
  visited[ref] = true;
  var r = officeFormula(cell.f, data, visited);
  delete visited[ref];
  return r;
}
function officeTableCompute(data) {
  var res = {};
  for (var r = 0; r < data.rows.length; r++) {
    for (var c = 0; c < data.cols.length; c++) {
      var cell = data.rows[r][c];
      if (cell && cell.f) res[officeRefName(c, r)] = officeFormulaCell(cell, officeRefName(c, r), data, {});
    }
  }
  return res;
}
function officeTableSort(data, col) {
  if (data.sortCol === col) data.sortDir = -data.sortDir;
  else { data.sortCol = col; data.sortDir = 1; }
  var head = data.rows[0], body = data.rows.slice(1), type = (data.cols[col] || {}).type;
  body.sort(function (x, y) {
    var na = officeTableNum(x[col]), nb = officeTableNum(y[col]);
    var cmp = (type === "number" || type === "money")
      ? (na === null ? 0 : na) - (nb === null ? 0 : nb)
      : String(x[col].v || "").localeCompare(String(y[col].v || ""));
    return cmp * data.sortDir;
  });
  data.rows = [head].concat(body);
}
function officeTableAddRow(data) {
  var row = [];
  for (var i = 0; i < data.cols.length; i++) row.push(officeTableCell(""));
  data.rows.push(row);
}
function officeTableAddCol(data) {
  if (data.cols.length >= 8) return false;
  data.cols.push({ name: "", type: "text" });
  for (var i = 0; i < data.rows.length; i++) data.rows[i].push(officeTableCell(""));
  return true;
}
function officeTableDelRow(data, idx) {
  if (idx <= 0 || idx >= data.rows.length) return false;
  data.rows.splice(idx, 1);
  return true;
}
