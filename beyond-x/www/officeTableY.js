// Office Phase 1 (JD35): table render. A formula cell shows its
// COMPUTED value; on focus it shows the formula, on blur it saves and
// re-renders. A bad formula shows its formula + «نه شو حسابېدای» +
// dataset.err. Header cells sort on click. Data layer officeTable.js;
// engine officeTableX.js. No inner markup, no fetch, no eval, no window object.
function officeTableSetCell(data, r, c, t) {
  data.rows[r][c] = (t.charAt(0) === "=") ? officeTableCell("", t) : officeTableCell(t, null);
}
function officeTableDisplay(cell, c, r, computed) {
  if (!cell.f) return String(cell.v == null ? "" : cell.v);
  var res = computed[officeRefName(c, r)];
  if (!res) return cell.f;
  return res.err ? cell.f + " (نه شو حسابېدای)" : String(res.v);
}
function officeTableTotals(data) {
  var sums = [];
  for (var c = 0; c < data.cols.length; c++) {
    var type = (data.cols[c] || {}).type, vals = [];
    for (var r = 1; r < data.rows.length; r++) {
      var n = officeTableNum(data.rows[r][c]);
      if (n !== null) vals.push(n);
    }
    if (!vals.length || (type !== "number" && type !== "money")) { sums.push(null); continue; }
    sums.push(type === "money" ? officeMoneySum(vals) : officeRound6(vals.reduce(function (a, b) { return a + b; }, 0)));
  }
  return sums;
}
function officeTableCellEl(cell, c, r, data, art, box, computed) {
  var div = document.createElement("div");
  div.contentEditable = "true";
  div.dataset.r = String(r);
  div.dataset.c = String(c);
  div.dataset.f = cell.f || "";
  div.dir = (cell.f || (data.cols[c] && (data.cols[c].type === "number" || data.cols[c].type === "money"))) ? "ltr" : "rtl";
  div.textContent = officeTableDisplay(cell, c, r, computed);
  var res = computed[officeRefName(c, r)];
  if (cell.f && res && res.err) div.dataset.err = res.err;
  div.addEventListener("focus", function () { if (div.dataset.f) div.textContent = div.dataset.f; });
  div.addEventListener("blur", function () {
    officeTableSetCell(data, r, c, div.textContent || "");
    officeSave(art);
    officeTableRender(box, art);
  });
  div.addEventListener("input", function () {
    officeTableSetCell(data, r, c, div.textContent || "");
    officeTableSaveSoon(art);
  });
  return div;
}
var officeTableTimer = null;
function officeTableSaveSoon(art) {
  if (officeTableTimer) clearTimeout(officeTableTimer);
  officeTableTimer = setTimeout(function () { officeSave(art); }, 500);
}
function officeTableRender(box, art) {
  wsClear(box);
  box.dir = "rtl";
  var data = art.data, computed = officeTableCompute(data);
  var dl = (typeof histDownload === "function") ? function (f, t) { officeMarkExport(art, f.split(".").pop()); histDownload(f, t); } : null;
  var title = wsEl("div", art.title || "");
  title.style.fontWeight = "bold";
  box.appendChild(title);
  var table = document.createElement("table");
  table.className = "md-table";
  for (var r = 0; r < data.rows.length; r++) {
    var tr = document.createElement("tr");
    for (var c = 0; c < data.cols.length; c++) {
      if (r === 0) {
        var th = document.createElement("th");
        th.textContent = String((data.cols[c] && data.cols[c].name) || data.rows[0][c].v || "");
        th.style.cursor = "pointer";
        (function (cc) { th.addEventListener("click", function () { officeTableSort(data, cc); officeSave(art); officeTableRender(box, art); }); })(c);
        tr.appendChild(th);
      } else {
        var td = document.createElement("td");
        td.appendChild(officeTableCellEl(data.rows[r][c], c, r, data, art, box, computed));
        tr.appendChild(td);
      }
    }
    table.appendChild(tr);
  }
  if (data.totals) table.appendChild(officeTableTotalsRow(data));
  box.appendChild(table);
  [["قطار ور اضافه کړه", function () { officeTableAddRow(data); officeSave(art); officeTableRender(box, art); }],
    ["کالم ور اضافه کړه", function () { if (officeTableAddCol(data)) { officeSave(art); officeTableRender(box, art); } else showToast("۸ کالمونه ډک شول"); }],
    ["مجموع", function () { data.totals = !data.totals; officeSave(art); officeTableRender(box, art); }],
    ["خوندي کړه", function () { if (officeSave(art)) showToast("خوندي شو"); }],
    ["کاپي", function () { officeDocCopy(officeTableToTsv(art)); }],
    ["صادر .csv", function () { if (dl) dl(officeFileName(art, "csv"), officeTableToCsv(art)); }],
    ["صادر .md", function () { if (dl) dl(officeFileName(art, "md"), officeTableToMd(art)); }],
    ["صادر .json", function () { if (dl) dl(officeFileName(art, "json"), officeToJson(art)); }]].forEach(function (b) {
    box.appendChild(wsBtn(b[0], b[1]));
  });
  return box;
}
