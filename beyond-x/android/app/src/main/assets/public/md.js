// Design Phase 2: the answer fill + wrap (D4). Long answers collapse
// after ~800 chars with a show-more button; every AI message gets its
// action row (actions.js). The wrapper runs at load; the store still
// holds the raw text, so history and search never see the markup.
var MD_LONG = 1500;
function mdFill(el, text) {
  var blocks = mdParse(text);
  var long = text.length > MD_LONG;
  var kept = 0, more = null;
  for (var i = 0; i < blocks.length; i++) {
    var target = el;
    if (long && kept >= 800) {
      if (!more) {
        more = document.createElement("div");
        more.style.display = "none";
      }
      target = more;
    }
    mdRenderBlock(target, blocks[i]);
    kept += mdBlockLen(blocks[i]);
  }
  if (more) {
    el.appendChild(more);
    var btn = document.createElement("button");
    btn.className = "md-more";
    btn.textContent = "نور وښیه";
    btn.addEventListener("click", function () { more.style.display = ""; btn.style.display = "none"; });
    el.appendChild(btn);
  }
}
function mdWrapMsg(msg, text) {
  if (mdHasMarkers(text)) {
    while (msg.firstChild) msg.removeChild(msg.firstChild);
    mdFill(msg, text);
  }
  if (typeof attachActions === "function") attachActions(msg, text);
}
// Wrap addMessage (ui.js): AI answers render as structured DOM.
var mdOrigAddMessage = addMessage;
addMessage = function (text, who) {
  mdOrigAddMessage(text, who);
  if (who !== "ai") return;
  var area = typeof document !== "undefined" ? document.getElementById("chatArea") : null;
  if (!area || !area.children || !area.children.length) return;
  mdWrapMsg(area.children[area.children.length - 1], text);
};
// Shared quiz adapter: the gateway sends answers as option indexes,
// laeGwQuizBox compares option text — map index to text (copy, spec unmutated).
function laeGwAdaptQuiz(spec) {
  var out = { questions: [] };
  if (!spec || !Array.isArray(spec.questions)) return out;
  var i, q;
  for (i = 0; i < spec.questions.length; i++) {
    q = spec.questions[i] || {};
    out.questions.push({ q: q.q, options: q.options, answer: (typeof q.answer === "number" && Array.isArray(q.options) && q.options[q.answer] !== undefined) ? q.options[q.answer] : q.answer });
  }
  return out;
}
// Living Answer, Phase 2: the course doing — lessons + quiz + engine link.
// The gateway stamps spec.engineUrl; ask.js already shows the engine link
// once per course answer, so this box adds its own link only when the
// stamped URL differs from the app constant (else the user sees two).
// Quiz answers arrive as option indexes — laeGwAdaptQuiz (above) maps them to text.
function laeGwCourseBox(box, spec) {
  if (!box || !spec || typeof spec !== "object") return false;
  var ls = Array.isArray(spec.lessons) ? spec.lessons : [];
  var qs = Array.isArray(spec.questions) ? spec.questions : [];
  if (!ls.length && !qs.length) return false;
  var i, j, L, q;
  if (typeof spec.title === "string" && spec.title) box.appendChild(wsEl("div", spec.title));
  var url = (typeof spec.engineUrl === "string") ? spec.engineUrl : "";
  if (url && (typeof COURSE_ENGINE_URL !== "string" || url !== COURSE_ENGINE_URL)) {
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "په ژوندي کورس کې یې خلاص کړه";
    var d = wsEl("div", "");
    d.appendChild(a);
    box.appendChild(d);
  }
  for (i = 0; i < ls.length; i++) {
    L = ls[i] || {};
    if (L.title) box.appendChild(wsEl("div", (i + 1) + ". " + L.title));
    if (L.text) box.appendChild(wsEl("div", L.text));
    if (Array.isArray(L.bullets)) for (j = 0; j < L.bullets.length; j++) box.appendChild(wsEl("div", "• " + L.bullets[j]));
  }
  if (qs.length && typeof laeGwQuizBox === "function") {
    var qb = wsEl("div", "");
    box.appendChild(qb);
    laeGwQuizBox(qb, laeGwAdaptQuiz({ questions: qs }));
  }
  return true;
}
