var D37_CORE = {attachBtn: 1, askInput: 1, voiceMicBtn: 1, sendBtn: 1, ppMsgState: 1};
function d37BuildTools() {
  var cp = d37El("chatPanel"), ia = d37El("inputArea");
  if (!cp || !ia || d37El("d37Tools")) return null;
  var tb = document.createElement("div");
  tb.id = "d37Tools";
  tb.className = "d37-quick";
  tb.style.display = "none";
  cp.insertBefore(tb, ia);
  return tb;
}
function d37TidyComposer() {
  var ia = d37El("inputArea");
  if (!ia) return 0;
  var tb = d37El("d37Tools") || d37BuildTools();
  if (!tb) return 0;
  var kids = Array.prototype.slice.call(ia.children), n = 0;
  for (var i = 0; i < kids.length; i++) {
    var k = kids[i];
    if (k.tagName === "INPUT" || !k.id || D37_CORE[k.id]) continue;
    if (typeof k.className === "string") k.className = (k.className ? k.className + " " : "") + "d37-btn";
    if (k.style) k.style.flex = "none";
    tb.appendChild(k);
    n++;
  }
  tb.style.display = tb.children.length ? "" : "none";
  return n;
}
