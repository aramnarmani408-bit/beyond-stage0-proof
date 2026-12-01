function d38MsgPost() {
  var area = d37El("chatArea");
  if (!area) return 0;
  var kids = Array.prototype.slice.call(area.children);
  var uIdx = (typeof msgEditUserIdx === "function") ? msgEditUserIdx() : [];
  var u = 0, n = 0;
  for (var i = 0; i < kids.length; i++) {
    var c = kids[i];
    if (!c || c.className !== "msg user") continue;
    var idx = (u < uIdx.length) ? uIdx[u] : -1; u++;
    if (c._d38Row) continue;
    c._d38Row = true;
    var edit = c._editBtn || null, del = null, row = null;
    for (var j = i + 1; j < kids.length; j++) {
      var s = kids[j];
      if (!s) break;
      if (s.className === "d38-msgacts") { row = s; continue; }
      if (s.className === "msg-edit-btn") { edit = s; continue; }
      if ((!s.className || s.className === "") && s.textContent === "ړنګ کړه") { del = s; continue; }
      break;
    }
    if (!row) { row = document.createElement("div"); row.className = "d38-msgacts"; area.insertBefore(row, kids[i + 1] || null); }
    var txt = (idx >= 0 && AppState.messages && AppState.messages[idx]) ? AppState.messages[idx].text : (c.textContent || "");
    var cp = document.createElement("button");
    cp.type = "button"; cp.className = "d38-mini"; cp.textContent = "کاپي";
    (function (t) { cp.addEventListener("click", function () { if (typeof copyAnswer === "function") copyAnswer(t); }); })(txt);
    row.appendChild(cp);
    if (edit) { try { area.removeChild(edit); } catch (e) {} row.appendChild(edit); if (edit.style) edit.style.display = ""; }
    var ovf = document.createElement("button");
    ovf.type = "button"; ovf.className = "d38-mini"; ovf.textContent = "⋯";
    ovf.setAttribute("aria-label", "نورې چارې");
    (function (ix) { ovf.addEventListener("click", function () { d38OpenMsgSheet({ kind: "user", idx: ix }); }); })(idx);
    row.appendChild(ovf);
    if (del) { try { area.removeChild(del); } catch (e) {} row.appendChild(del); if (del.style) del.style.display = "none"; }
    n++;
  }
  return n;
}
function d38ActPost() {
  var area = d37El("chatArea");
  if (!area) return 0;
  var kids = Array.prototype.slice.call(area.children);
  var n = 0;
  for (var i = 0; i < kids.length; i++) {
    var r = kids[i];
    if (!r || r.className !== "act-row" || r._d38Done) continue;
    r._d38Done = true;
    var hasOvf = false;
    for (var j = 0; j < r.children.length; j++) {
      var b = r.children[j];
      if (b.textContent === "👍" || b.textContent === "👎" || b.textContent === "🔊") { if (b.style) b.style.display = "none"; }
      if (b.textContent === "⋯") hasOvf = true;
    }
    if (!hasOvf) {
      var ovf = document.createElement("button");
      ovf.type = "button"; ovf.className = "d38-mini"; ovf.textContent = "⋯";
      ovf.setAttribute("aria-label", "نورې چارې");
      var prev = (i > 0) ? kids[i - 1] : null;
      var t = (prev && prev.textContent) ? prev.textContent : "";
      (function (tx) { ovf.addEventListener("click", function () { d38OpenMsgSheet({ kind: "ai", text: tx }); }); })(t);
      r.appendChild(ovf);
    }
    n++;
  }
  return n;
}
var D38_DONE = false;
function d38Init() {
  if (D38_DONE) return false;
  D38_DONE = true;
  d38InjectStyle();
  if (typeof d38InjectStyle2 === "function") d38InjectStyle2();
  if (typeof D37_COLLECTED !== "undefined" && D37_COLLECTED) { for (var i = 0; i < D37_COLLECTED.length; i++) d38CollectAction(D37_COLLECTED[i]); D37_COLLECTED.length = 0; }
  d38ReplaceAttachBtn(); d38BuildModeBtn(); d38BuildModeInd();
  if (typeof buildHeader === "function" && !buildHeader._d38) { var _bh = buildHeader; buildHeader = function () { var h = _bh(); if (h) d38AfterHeader(h); return h; }; buildHeader._d38 = true; }
  var _db = d37El("drawerBtn");
  var _h = _db ? (_db.parentNode || _db.parent) : null;
  if (_h) d38AfterHeader(_h);
  if (typeof msgEditAttachAll === "function" && !msgEditAttachAll._d38) { var _m = msgEditAttachAll; msgEditAttachAll = function () { var r = _m(); d38MsgPost(); return r; }; msgEditAttachAll._d38 = true; }
  if (typeof attachActions === "function" && !attachActions._d38) { var _a = attachActions; attachActions = function (e, t) { var r = _a(e, t); d38ActPost(); return r; }; attachActions._d38 = true; }
  if (typeof d37ApplyView === "function" && !d37ApplyView._d38) { var _v = d37ApplyView; d37ApplyView = function () { var r = _v(); d38SyncChips(); d38ModeSync(); return r; }; d37ApplyView._d38 = true; }
  d38WrapChatRow();
  d38SyncChips(); d38ModeSync(); d38MsgPost(); d38ActPost();
  return true;
}
d38Init();
