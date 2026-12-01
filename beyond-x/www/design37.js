var D37_CSS = ":root{--r:16px;--r2:24px;--t:44px;--pad:16px;--font:\"Noto Naskh Arabic\",Tahoma,sans-serif}*,*::before,*::after{box-sizing:border-box}html,body{overflow-x:hidden}body{font-family:var(--font)}#main{width:100%;max-width:768px;margin:0 auto;min-width:0}#chatPanel{width:100%}#chatPanel,#chatArea{min-width:0}#chatArea{padding:4px var(--pad) 16px;overflow-y:auto;overflow-x:hidden}#main header{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-height:56px;padding:8px var(--pad)}#main header>span:nth-of-type(2){flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}body.d37-conv #welcome{display:none}.d37-home{padding:8px var(--pad) 4px}.d37-chips{display:grid;grid-template-columns:1fr 1fr;gap:10px}.d37-btn{min-height:var(--t);border:1px solid var(--bd);border-radius:12px;background:var(--sf);color:var(--tx);cursor:pointer}.d37-chip{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--r);font-size:14px}.d37-chip svg{color:var(--ac)}.d37-quick{display:flex;gap:8px;padding:8px var(--pad) 0;overflow-x:auto}.d37-quick button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;border-radius:20px;color:var(--mu);font-size:13px}.d37-quick button.on{color:var(--ac);border-color:var(--ac);background:#E8F3FE;font-weight:700}#chatPanel #inputArea{display:flex;align-items:flex-end;gap:8px;border:1px solid var(--bd);border-radius:var(--r2);margin:8px var(--pad) calc(8px + env(safe-area-inset-bottom));padding:6px}#chatPanel #inputArea button{flex:none;width:var(--t);height:var(--t);min-width:var(--t);min-height:var(--t);border-radius:50%;font-size:18px}#chatPanel #inputArea #ppMsgState button{width:auto;height:auto;min-width:0;min-height:0;border-radius:12px;padding:6px 10px;font-size:13px}#askInput{flex:1;min-width:0;min-height:var(--t);max-height:132px;border:0;outline:0;resize:none;overflow-y:auto;padding:10px 4px;font:inherit;line-height:1.5;background:transparent;color:var(--tx)}#chatArea .msg{max-width:85%;min-width:0;overflow-wrap:anywhere;word-break:break-word}#chatArea .msg pre,#chatArea .msg code,#chatArea .msg table,.md-table{display:block;max-width:100%;overflow-x:auto}#chatArea .msg table{border-collapse:collapse}#chatArea>button{align-self:flex-start;max-width:100%}.d37-thinking{display:flex;gap:8px;align-items:center;padding:12px 14px;margin:6px 0;border-radius:16px 16px 16px 4px;background:var(--cd);color:var(--mu);max-width:85%}.d37-thinking i{width:8px;height:8px;border-radius:50%;background:var(--mu);animation:d37p 1s infinite}@keyframes d37p{50%{opacity:.3}}#d37History{display:none;flex:1;flex-direction:column;min-height:0;overflow-y:auto;padding:8px var(--pad) 16px}#d37History.open{display:flex}#d37History .d37-hrow{display:flex;gap:8px;align-items:center;margin:8px 0}#d37History .d37-hrow div{flex:1;font-weight:700;font-size:16px}#d37History button svg{color:var(--ac)}#d37History ul{list-style:none;margin:0;padding:0}#d37History li.grp{color:var(--mu);font-size:12px;padding:10px 4px 4px}#d37History li.chat{border-bottom:1px solid var(--bd);padding:10px 4px}@media (max-width:768px){aside#drawer{display:none}#xcoreLine{display:none}}img,video{max-width:100%}";
function d37El(id) { try { return document.getElementById(id); } catch (e) { return null; } }
function d37InjectStyle() {
  if (typeof document === "undefined" || !document.head) return false;
  if (document.getElementById("d37Style")) return false;
  var st = document.createElement("style");
  st.id = "d37Style";
  st.textContent = D37_CSS;
  document.head.appendChild(st);
  return true;
}
function d37Svg(paths, size) {
  var ns = "http://www.w3.org/2000/svg";
  var hasNs = typeof document.createElementNS === "function";
  var s = hasNs ? document.createElementNS(ns, "svg") : document.createElement("svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("width", size || 20);
  s.setAttribute("height", size || 20);
  s.setAttribute("fill", "none");
  s.setAttribute("stroke", "currentColor");
  s.setAttribute("stroke-width", "2");
  s.setAttribute("stroke-linecap", "round");
  s.setAttribute("stroke-linejoin", "round");
  for (var i = 0; i < paths.length; i++) {
    var p = hasNs ? document.createElementNS(ns, "path") : document.createElement("path");
    p.setAttribute("d", paths[i]);
    s.appendChild(p);
  }
  return s;
}
function d37Btn(label, icon, size, fn, cls) {
  var b = document.createElement("button");
  b.type = "button";
  if (cls) b.className = cls;
  if (icon) b.appendChild(d37Svg(icon, size));
  var s = document.createElement("span");
  s.textContent = label;
  b.appendChild(s);
  b.setAttribute("aria-label", label);
  b.addEventListener("click", fn);
  return b;
}
