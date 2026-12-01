function d38OpenMsgSheet(o) {
  if (!o) return null;
  var items = [];
  if (o.kind === "user") {
    if (o.idx >= 0) (function (ix) { items.push({ label: "ړنګ کړه", fn: function () { if (typeof ppMsgDelete === "function") ppMsgDelete(ix); } }); })(o.idx);
  } else {
    var t = o.text || "";
    items.push({ label: "خوښ شو", fn: function () { if (typeof feedbackAnswer === "function") feedbackAnswer(t, true); } });
    items.push({ label: "خوښ نه شو", fn: function () { if (typeof feedbackAnswer === "function") feedbackAnswer(t, false); } });
    items.push({ label: "ځواب واوره", fn: function () { if (typeof viSpeakLong === "function") viSpeakLong(t); } });
  }
  return d38OpenSheet("د پیغام چارې", items);
}
function d38OpenHistSheet(c, li, main) {
  if (!c) return null;
  var items = [];
  items.push({ label: "پن کړه", fn: function () { if (typeof chatPin === "function") chatPin(c.id); } });
  items.push({ label: "نوم بدلول", fn: function () { if (typeof chatRenameStart === "function") chatRenameStart(c.id, li, main); } });
  items.push({ label: "ارشیف", fn: function () { if (typeof chatArchive === "function") chatArchive(c.id); } });
  var armed = (typeof chatDeleteArm !== "undefined" && chatDeleteArm === c.id);
  items.push({ label: armed ? "ډاډه یې؟ — ړنګ کړه" : "ړنګ کړه", fn: function () {
    if (typeof chatDelete !== "function") return;
    if (typeof chatDeleteArm !== "undefined" && chatDeleteArm === c.id) { chatDelete(c.id); return; }
    chatDelete(c.id);
    d38OpenHistSheet(c, li, main);
  } });
  items.push({ label: "شریکول", fn: function () { if (typeof shareChat === "function") shareChat(c.id); } });
  items.push({ label: "کاپي کړه", fn: function () { if (typeof histDuplicate === "function") histDuplicate(c.id); } });
  items.push({ label: "TXT", fn: function () { if (typeof histExportOne === "function") histExportOne(c.id, "txt"); } });
  items.push({ label: "JSON", fn: function () { if (typeof histExportOne === "function") histExportOne(c.id, "json"); } });
  return d38OpenSheet("د خبرو چارې", items);
}
function d38PickChips() {
  var pool = (typeof D37_CHIPS !== "undefined") ? D37_CHIPS : [];
  var learn = null, img = null, docs = null;
  for (var j = 0; j < pool.length; j++) {
    if (pool[j][0].indexOf("زده کړه") !== -1) learn = pool[j];
    if (pool[j][0].indexOf("انځور") !== -1) img = pool[j];
    if (pool[j][0].indexOf("سندونه") !== -1) docs = pool[j];
  }
  if (!learn) learn = ["زده کړه", ["M12 6C10 4.5 7 4 4 4v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z", "M12 6v14"], "انګلیسي زده کړم"];
  if (!img) img = ["انځور", ["M3 5h18v14H3z", "M3 16l5-5 4 4 3-3 6 6"], "یو انځور جوړ کړه: غرونه"];
  if (!docs) docs = ["سندونه", ["M6 2h9l5 5v15H6z", "M14 2v6h6"], "یو رسمي لیک ولیکه"];
  var last = null;
  var chats = (typeof AppState !== "undefined" && AppState && Array.isArray(AppState.chats)) ? AppState.chats : [];
  for (var i = 0; i < chats.length; i++) {
    var c = chats[i];
    if (c && Array.isArray(c.messages) && c.messages.length > 0 && (!last || (c.updated || 0) >= (last.updated || 0))) last = c;
  }
  if (last) {
    var cont = ["وروستۍ خبرې", ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5", "M12 7v5l4 2"], null, null];
    cont[3] = (function (id) { return function () { if (typeof switchChat === "function") switchChat(id); if (typeof d37SyncFromPanel === "function") d37SyncFromPanel("chat"); if (typeof d37ApplyView === "function") d37ApplyView(); }; })(last.id);
    return [cont, docs];
  }
  return [learn, img];
}
function d38SyncChips() {
  var home = d37El("d37Home");
  if (!home) return 0;
  var grid = null;
  for (var i = 0; i < home.children.length; i++) if (home.children[i].className && home.children[i].className.indexOf("d37-chips") !== -1) grid = home.children[i];
  if (!grid) return 0;
  while (grid.firstChild) grid.removeChild(grid.firstChild);
  var picks = d38PickChips();
  for (var j = 0; j < picks.length; j++) {
    (function (p) {
      var fn = p[3] ? p[3] : function () { if (typeof d37Ask === "function") d37Ask(p[2]); };
      grid.appendChild(d37Btn(p[0], p[1], 20, fn, "d37-chip d37-btn"));
    })(picks[j]);
  }
  return picks.length;
}
