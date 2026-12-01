function d38ReplaceAttachBtn() {
  var ia = d37El("inputArea");
  if (!ia) return null;
  var old = d37El("attachBtn");
  if (!old || old._d38Plus) return old;
  var b = document.createElement("button");
  b.id = "attachBtn"; b.type = "button"; b.textContent = "+";
  b.setAttribute("aria-label", "اضافه کول");
  b._d38Plus = true;
  b.addEventListener("click", function () { d38OpenPlusSheet(); });
  ia.insertBefore(b, ia.firstChild);
  try { ia.removeChild(old); } catch (e) {}
  return b;
}
function d38BuildModeBtn() {
  var ia = d37El("inputArea");
  if (!ia || d37El("d38ModeBtn")) return null;
  var b = document.createElement("button");
  b.id = "d38ModeBtn"; b.type = "button"; b.className = "d38-mode-btn";
  b.setAttribute("aria-label", "حالتونه");
  b.appendChild(d37Svg(["M4 6h16", "M7 12h10", "M4 18h16"], 20));
  b.addEventListener("click", function () { d38OpenModeSheet(); });
  ia.insertBefore(b, ia.children[1] || null);
  return b;
}
function d38BuildModeInd() {
  var cp = d37El("chatPanel"), ia = d37El("inputArea");
  if (!cp || !ia || d37El("d38ModeInd")) return null;
  var ind = document.createElement("div");
  ind.id = "d38ModeInd";
  var sp = document.createElement("span");
  sp.id = "d38ModeIndText";
  ind.appendChild(sp);
  var x = document.createElement("button");
  x.type = "button"; x.textContent = "✕";
  x.setAttribute("aria-label", "حالت لرې کړه");
  ind.appendChild(x);
  ind.addEventListener("click", function () { d38ModeClear(); });
  cp.insertBefore(ind, ia);
  return ind;
}
function d38AfterHeader(h) {
  if (!h || d37El("d38HistBtn")) return null;
  var hb = document.createElement("button");
  hb.id = "d38HistBtn"; hb.type = "button"; hb.className = "d38-hbtn";
  hb.setAttribute("aria-label", "تاریخچه");
  hb.appendChild(d37Svg(["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5", "M12 7v5l4 2"], 20));
  hb.addEventListener("click", function () { if (typeof d37ShowHistory === "function") d37ShowHistory(); });
  h.insertBefore(hb, h.firstChild);
  var nb = document.createElement("button");
  nb.id = "d38NewBtn"; nb.type = "button"; nb.className = "d38-hbtn";
  nb.setAttribute("aria-label", "نوې خبرې");
  nb.appendChild(d37Svg(["M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"], 20));
  nb.addEventListener("click", function () { if (typeof newChat === "function") newChat(); });
  h.appendChild(nb);
  return hb;
}
function d38WrapChatRow() {
  if (typeof chatRowEl !== "function" || chatRowEl._d38) return false;
  var _orig = chatRowEl;
  chatRowEl = function (c) {
    var li = _orig(c);
    if (!li || li._d38Row) return li;
    li._d38Row = true;
    var acts = li.children[li.children.length - 1];
    if (!acts) return li;
    while (acts.firstChild) acts.removeChild(acts.firstChild);
    var b = document.createElement("button");
    b.type = "button"; b.className = "d38-rowmenu"; b.textContent = "⋯";
    b.setAttribute("aria-label", "خبرې چارې");
    (function (chat, row, main) {
      b.addEventListener("click", function (e) { if (e && typeof e.stopPropagation === "function") e.stopPropagation(); d38OpenHistSheet(chat, row, main); });
    })(c, li, li.children[0]);
    acts.appendChild(b);
    return li;
  };
  chatRowEl._d38 = true;
  return true;
}
