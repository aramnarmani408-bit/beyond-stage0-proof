var D38_CSS2 = "#ppIntroPanel,#ppPermPanel{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;background:linear-gradient(160deg,#DCEBFD,#FFF 55%,#E8F3FE)!important}#ppIntroPanel h2,#ppPermPanel h2{font-size:26px;margin:0;color:var(--tx)}#ppIntroPanel div,#ppPermPanel div{font-size:16px;line-height:1.6;color:var(--mu)}#ppIntroPanel button,#ppPermPanel button{border-radius:999px;padding:12px 28px;font-size:16px;font-weight:700;background:linear-gradient(135deg,#2c67c5,#4a86e8);color:#fff;border:0;box-shadow:0 6px 20px rgba(44,103,197,.35);cursor:pointer}#ppPermPanel button:first-of-type{background:var(--gb);color:var(--tx);border:var(--bd2);box-shadow:var(--sh2)}@media (max-width:768px){aside#drawer{display:flex;position:fixed;top:0;right:0;bottom:0;width:min(84%,340px);background:rgba(255,255,255,.88);backdrop-filter:blur(20px) saturate(1.4);box-shadow:-12px 0 40px rgba(13,13,13,.18);z-index:70}body nav#bottomNav{display:none}body #main{padding-bottom:0}#slogan{display:none}}";
function d38InjectStyle2() {
  if (typeof document === "undefined" || !document.head) return false;
  if (document.getElementById("d38Style2")) return false;
  var st = document.createElement("style");
  st.id = "d38Style2";
  st.textContent = D38_CSS2;
  document.head.appendChild(st);
  return true;
}
var D38_ACTIONS = [];
function d38CollectAction(btn) {
  if (!btn) return false;
  if (typeof d37IsChatOnly === "function" && d37IsChatOnly(btn)) return false;
  var label = (btn.textContent || "").trim();
  if (!label) return false;
  for (var i = 0; i < D38_ACTIONS.length; i++) if (btn.id && D38_ACTIONS[i].id === btn.id) return false;
  D38_ACTIONS.push({ label: label, el: btn, id: btn.id || "" });
  return true;
}
function d38RemoveEl(el) {
  if (!el) return false;
  try { var p = el.parentNode || el.parent; if (p) { p.removeChild(el); return true; } } catch (e) {}
  return false;
}
function d38CloseSheet() {
  d38RemoveEl(d37El("d38Sheet"));
  d38RemoveEl(d37El("d38Scrim"));
  return true;
}
function d38OpenSheet(title, items) {
  d38CloseSheet();
  var b = document.body;
  if (!b) return null;
  var sc = document.createElement("div");
  sc.id = "d38Scrim"; sc.className = "d38-scrim";
  sc.addEventListener("click", d38CloseSheet);
  b.appendChild(sc);
  var sh = document.createElement("div");
  sh.id = "d38Sheet"; sh.className = "d38-sheet";
  var h = document.createElement("h3");
  h.textContent = title;
  sh.appendChild(h);
  for (var i = 0; i < items.length; i++) {
    (function (it) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = it.label;
      btn.setAttribute("aria-label", it.label);
      btn.addEventListener("click", function () { d38CloseSheet(); if (typeof it.fn === "function") it.fn(); });
      sh.appendChild(btn);
    })(items[i]);
  }
  b.appendChild(sh);
  return sh;
}
function d38OpenPlusSheet() {
  var items = [];
  for (var i = 0; i < D38_ACTIONS.length; i++) {
    (function (a) { items.push({ label: a.label, fn: function () { if (a.el && typeof a.el.click === "function") a.el.click(); } }); })(D38_ACTIONS[i]);
  }
  items.push({ label: "انځور ضمیمه کړه", fn: function () { if (typeof attachInputEl !== "undefined" && attachInputEl) attachInputEl.click(); } });
  items.push({ label: "کامره", fn: function () { if (typeof ppImgPick === "function") ppImgPick(); } });
  return d38OpenSheet("اضافه کول", items);
}
function d38OpenModeSheet() {
  var items = [];
  var defs = (typeof D37_QUICK_DEFS !== "undefined") ? D37_QUICK_DEFS : [];
  for (var i = 0; i < defs.length; i++) {
    (function (d) { items.push({ label: d[1], fn: function () { d38ModeSet(d[0]); } }); })(defs[i]);
  }
  return d38OpenSheet("حالت وټاکه", items);
}
function d38ModeSet(mode) {
  if (typeof d37QuickSet === "function") d37QuickSet(mode);
  d38ModeSync(mode);
  return true;
}
function d38ModeClear() {
  if (typeof d37QuickClear === "function") d37QuickClear();
  d38ModeSync("");
  return true;
}
function d38ModeSync(mode) {
  var ind = d37El("d38ModeInd");
  if (!ind) return false;
  var m = (typeof mode === "string") ? mode : ((typeof D37_QUICK !== "undefined") ? D37_QUICK : "");
  var sp = d37El("d38ModeIndText");
  if (!m) { if (ind.classList) ind.classList.remove("on"); if (sp) sp.textContent = ""; return false; }
  if (sp) { var lbl = m; var defs = (typeof D37_QUICK_DEFS !== "undefined") ? D37_QUICK_DEFS : []; for (var i = 0; i < defs.length; i++) if (defs[i][0] === m) lbl = defs[i][1]; sp.textContent = lbl + " فعال"; }
  if (ind.classList) ind.classList.add("on");
  return true;
}
