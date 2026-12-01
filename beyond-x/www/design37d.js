var D37_CORE = {attachBtn: 1, askInput: 1, voiceMicBtn: 1, sendBtn: 1, ppMsgState: 1, d38ModeBtn: 1};
var D37_COLLECTED = [];
// Chat-only capabilities (arman, 2026-12-01 ~12:52): course, physics,
// document and files are NEVER menu entries — not in the tools row and
// not in the + sheet either. They are invoked only by asking in chat
// and X builds them at request time in the answer. Any composer button
// for one of these is removed here and dropped, never registered.
var D37_CHAT_ONLY_IDS = {ppCourseWsBtn: 1, ppPhys11Btn: 1, ppDocBtn: 1, ppFileWsBtn: 1};
function d37IsChatOnly(el) {
  if (!el) return false;
  if (el.id && D37_CHAT_ONLY_IDS[el.id]) return true;
  var t = el.textContent || "";
  return t.indexOf("کورس") !== -1 || t.indexOf("فزیک") !== -1 || t.indexOf("سند") !== -1 || t.indexOf("فایلونه") !== -1;
}
function d37BuildTools() {
  // Phase 2: the 8-shortcut tools row is gone. Non-core composer
  // buttons are collected into the + sheet registry instead (see
  // d37TidyComposer); there is no visible row anywhere.
  return null;
}
function d37TidyComposer() {
  var ia = d37El("inputArea");
  if (!ia) return 0;
  var kids = Array.prototype.slice.call(ia.children), n = 0;
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    if (k.tagName === "INPUT" || !k.id || D37_CORE[k.id]) continue;
    try { ia.removeChild(k); } catch (e) {}
    if (d37IsChatOnly(k)) continue;
    if (typeof k.className === "string") k.className = (k.className ? k.className + " " : "") + "d37-btn";
    if (k.style) k.style.flex = "none";
    if (typeof d38CollectAction === "function" && typeof D38_ACTIONS !== "undefined" && D38_ACTIONS) { if (d38CollectAction(k)) n++; }
    else { D37_COLLECTED.push(k); n++; }
  }
  return n;
}
