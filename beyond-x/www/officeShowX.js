// Office Phase 1 (JD35): «ژوندی کړه» upgrades + re-attach. An AI
// message with a Markdown table ("\n|") or headings ("\n#") gets an
// upgrade button (a sibling, so the message text stays clean for
// anchor matching). Table first. After renderChatMessages rebuilds
// the chat, saved boxes re-attach at their anchors. Dispatcher is
// officeShow.js. No inner markup, no fetch, no eval, no window object.
function officeUpgradeClick(m, text) {
  var data = null, type = null;
  if (text.indexOf("\n|") !== -1) { data = officeTableFromMd(text); if (data) type = "table"; }
  if (!data && text.indexOf("\n#") !== -1) { data = officeDocFromText(text); type = "document"; }
  if (!data) { showToast("ژوندی کېدای نشي"); return; }
  var box = document.createElement("div");
  officeInsertAfter(m, box);
  var spec = (type === "table") ? { title: "", cols: data.cols, rows: data.rows } : { title: "", blocks: data.blocks };
  officeShow(box, { type: type, title: "", spec: spec });
}
function officeAttachUpgrades() {
  var area = officeChatArea();
  if (!area) return;
  var kids = area.children;
  for (var i = 0; i < kids.length; i++) {
    var msg = kids[i];
    if (!officeIsAiMsg(msg) || (msg.dataset && msg.dataset.officeUpgraded)) continue;
    var t = msg.textContent || "";
    if (t.indexOf("\n|") === -1 && t.indexOf("\n#") === -1) continue;
    (function (m, text) {
      var wrap = wsEl("div", "");
      wrap.dataset.role = "office-upgrade";
      wrap.appendChild(wsBtn("ژوندی کړه", function () { officeUpgradeClick(m, text); }));
      officeInsertAfter(m, wrap);
      m.dataset.officeUpgraded = "1";
    })(msg, t);
  }
}
function officeReattach() {
  var area = officeChatArea();
  if (!area) return;
  var all = officeLoadAll();
  for (var i = 0; i < all.length; i++) {
    var art = all[i];
    if (typeof document !== "undefined" && document.getElementById && document.getElementById("office-" + art.id)) continue;
    var box = document.createElement("div");
    box.id = "office-" + art.id;
    var anchorEl = officeAnchorFind(art.anchor || "", art.anchorIdx || 0);
    if (anchorEl) officeInsertAfter(anchorEl, box);
    else area.appendChild(box);
    officeRenderInto(box, art);
  }
}
