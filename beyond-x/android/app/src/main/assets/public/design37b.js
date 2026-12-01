var D37_CHIPS = [["زده کړه", ["M12 6C10 4.5 7 4 4 4v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z", "M12 6v14"], "انګلیسي زده کړم"], ["پروګرام", ["M8 6l-6 6 6 6", "M16 6l6 6-6 6"], "یو پروګرام ولیکه چې «سلام» چاپ کړي"], ["سندونه", ["M6 2h9l5 5v15H6z", "M14 2v6h6"], "یو رسمي لیک ولیکه"], ["انځور", ["M3 5h18v14H3z", "M3 16l5-5 4 4 3-3 6 6"], "یو انځور جوړ کړه: غرونه"]];
var D37_QUICK_DEFS = [["deep", "ژور فکر", ["M9 18h6", "M10 21h4", "M12 3a6 6 0 0 0-4 10c.8.8 1 1.5 1 3h6c0-1.5.2-2.2 1-3a6 6 0 0 0-4-10z"], "په ژور فکر سره ځواب راکړه: "], ["research", "څېړنه", ["M11 11m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0", "M21 21l-4.3-4.3"], "څېړنه وکړه: "], ["image", "انځور جوړول", ["M3 5h18v14H3z", "M3 16l5-5 4 4 3-3 6 6"], "یو انځور جوړ کړه: "]];
var D37_QUICK = "";
function d37Ask(q) {
  var inp = d37El("askInput");
  if (!inp) return;
  inp.value = q;
  if (typeof sendQuestion === "function") sendQuestion();
}
function d37QuickClear() {
  D37_QUICK = "";
  var row = d37El("d37Quick");
  if (row) for (var i = 0; i < row.children.length; i++) {
    var b = row.children[i];
    if (b.classList) b.classList.remove("on");
  }
}
function d37QuickSet(mode) {
  D37_QUICK = mode;
  var starter = "";
  for (var i = 0; i < D37_QUICK_DEFS.length; i++) if (D37_QUICK_DEFS[i][0] === mode) starter = D37_QUICK_DEFS[i][3];
  var inp = d37El("askInput");
  if (inp) {
    inp.value = starter;
    inp._d37Quick = mode;
    inp._d37Starter = starter;
    if (inp.focus) inp.focus();
  }
  var row = d37El("d37Quick");
  if (row) for (var j = 0; j < row.children.length; j++) {
    var b = row.children[j];
    if (b.classList) b.classList.toggle("on", b._d37Mode === mode);
  }
}
function d37BuildHome() {
  var cp = d37El("chatPanel"), ca = d37El("chatArea");
  if (!cp || !ca || d37El("d37Home")) return null;
  var home = document.createElement("div");
  home.id = "d37Home";
  home.className = "d37-home";
  var grid = document.createElement("div");
  grid.className = "d37-chips";
  D37_CHIPS.forEach(function (c) {
    grid.appendChild(d37Btn(c[0], c[1], 20, function () { d37Ask(c[2]); }, "d37-chip d37-btn"));
  });
  home.appendChild(grid);
  cp.insertBefore(home, ca);
  return home;
}
function d37BuildQuick() {
  var cp = d37El("chatPanel"), ia = d37El("inputArea");
  if (!cp || !ia || d37El("d37Quick")) return null;
  var row = document.createElement("div");
  row.id = "d37Quick";
  row.className = "d37-quick";
  D37_QUICK_DEFS.forEach(function (q) {
    var b = d37Btn(q[1], q[2], 16, function () { d37QuickSet(q[0]); }, "d37-btn");
    b._d37Mode = q[0];
    row.appendChild(b);
  });
  cp.insertBefore(row, ia);
  return row;
}
function d37BuildHistory() {
  var m = d37El("main");
  if (!m || d37El("d37History")) return null;
  var v = document.createElement("div");
  v.id = "d37History";
  var top = document.createElement("div");
  top.className = "d37-hrow";
  var t = document.createElement("div");
  t.textContent = "تاریخچه";
  top.appendChild(t);
  top.appendChild(d37Btn("نوې خبرې", ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"], 16, function () { newChat(); }, "d37-btn"));
  top.appendChild(d37Btn("تړل", ["M6 6l12 12", "M18 6L6 18"], 16, function () { d37HideHistory(); }, "d37-btn"));
  v.appendChild(top);
  var ul = document.createElement("ul");
  ul.id = "d37HistoryList";
  v.appendChild(ul);
  m.appendChild(v);
  return v;
}
function d37ShowThinking(text) {
  var a = d37El("chatArea");
  if (!a) return;
  var b = d37El("d37Thinking");
  if (!b) {
    b = document.createElement("div");
    b.id = "d37Thinking";
    b.className = "d37-thinking";
    b.appendChild(document.createElement("i"));
    var s = document.createElement("span");
    s.id = "d37ThinkingText";
    b.appendChild(s);
    a.appendChild(b);
  }
  var t = d37El("d37ThinkingText");
  if (t) t.textContent = text;
  try {
    var atBottom = a.scrollHeight - a.scrollTop - (a.clientHeight || 0) < 60;
    if (atBottom) a.scrollTop = a.scrollHeight;
  } catch (e) {}
}
function d37HideThinking() {
  try {
    var a = d37El("chatArea"), b = d37El("d37Thinking");
    if (a && b) a.removeChild(b);
  } catch (e) {}
}
