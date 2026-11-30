// Office Phase 1 (JD35): document block elements + focus-only toolbar
// + copy. The toolbar shows ONLY while the document box is focused
// (hide-until-asked). One handler table drives B/I/U/H1/H2/H3/lists/
// highlight; the 6 color dots cycle the block color. No inner markup,
// no fetch, no eval, no window object., no backticks.
function officeDocBlockEls(box) {
  var out = [];
  for (var i = 0; i < box.children.length; i++) { var el = box.children[i]; if (el.dataset && el.dataset.idx) out.push(el); }
  return out;
}
function officeDocBlockEl(b, idx, onEdit) {
  var el = document.createElement((b.k === "h1" || b.k === "h2" || b.k === "h3") ? b.k : "div");
  el.dataset.k = b.k;
  el.dataset.idx = String(idx);
  el.contentEditable = "true";
  el.dir = (b.k === "code" || b.k === "math") ? "ltr" : "rtl";
  el.textContent = b.text || "";
  var sz = { h1: "1.4em", h2: "1.2em", h3: "1.1em" };
  if (sz[b.k]) el.style.fontSize = sz[b.k];
  if (b.k === "quote") el.style.borderRight = "3px solid #2C67C5";
  officeDocApplyMarks(el, b.marks);
  el.addEventListener("paste", function (ev) {
    try { ev.preventDefault(); var t = ev.clipboardData ? ev.clipboardData.getData("text/plain") : "";
      if (t) { el.textContent += t; if (onEdit) onEdit(); } } catch (e) {}
  });
  el.addEventListener("input", function () { if (onEdit) onEdit(); });
  return el;
}
function officeDocFocusedIdx(box) {
  var ae = document.activeElement, els = officeDocBlockEls(box);
  for (var i = 0; i < els.length; i++) if (els[i] === ae) return parseInt(els[i].dataset.idx, 10);
  return 0;
}
function officeDocToolbar(box, art, render) {
  var bar = wsEl("div", "");
  bar.dataset.role = "toolbar";
  bar.style.display = "none";
  var hit = function (code) {
    return function () {
      var b = art.data.blocks[officeDocFocusedIdx(box)];
      if (!b) return;
      if (code === "b" || code === "i" || code === "u" || code === "hl") {
        b.marks = officeDocMarksOf(b.marks);
        b.marks[code] = !b.marks[code];
      } else b.k = code;
      officeSave(art);
      render();
    };
  };
  [["B", "b"], ["I", "i"], ["U", "u"], ["H1", "h1"], ["H2", "h2"], ["H3", "h3"],
    ["•", "ul"], ["1.", "ol"], ["روښانه", "hl"]].forEach(function (a) {
    bar.appendChild(wsBtn(a[0], hit(a[1])));
  });
  OFFICE_COLORS.forEach(function (c) {
    var btn = wsBtn("●", function () {
      var b = art.data.blocks[officeDocFocusedIdx(box)];
      if (!b) return;
      b.marks = officeDocMarksOf(b.marks);
      b.marks.c = (b.marks.c === c) ? null : c;
      officeSave(art);
      render();
    });
    btn.style.color = c;
    bar.appendChild(btn);
  });
  box.addEventListener("focusin", function () { bar.style.display = ""; });
  box.addEventListener("focusout", function () { setTimeout(function () { bar.style.display = "none"; }, 300); });
  return bar;
}
function officeDocCopy(t) {
  if (typeof docCopy === "function") { docCopy(t); return; }
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { showToast("کاپي شو"); }, function () { showToast("کاپي نشوه"); });
      return;
    }
  } catch (e) {}
  showToast("کاپي نشوه — متن وټاکئ");
}
