// Office in the Answer, Phase 1 (JD35): the office store.
// One common artifact format for all three workspaces (R5): every
// artifact carries id, type, version, revision, timestamp, export
// and its conversation link (convId + anchor). The chat transcript
// is NEVER the document database — the store holds the STRUCTURE,
// so work stays editable after reopening (the VS store pattern).
// Caps mirror docws.js: max 20 artifacts, 100,000 bytes total;
// oldest evicted first. No fetch, no inner markup, no eval.
var OFFICE_KEY = "beyondx-office-v1", OFFICE_MAX = 20, OFFICE_MAX_BYTES = 100000;
var officeSeq = 0;
function officeNew(type, title, data, convId, anchor, anchorIdx) {
  return { id: "off" + Date.now() + "-" + (officeSeq++), type: type, v: 1, rev: 1,
    updated: Date.now(), convId: convId || "", anchor: anchor || "", anchorIdx: anchorIdx || 0,
    title: String(title || "").slice(0, 200), data: data || {}, prev: null,
    export: null };
}
// Last export, recorded without touching rev: export is metadata,
// not a content revision. Null until the first export.
function officeMarkExport(art, kind) {
  if (!art || !officeValidate(art)) return false;
  art.export = { kind: String(kind || ""), at: Date.now() };
  var list = officeLoadAll(), found = false;
  for (var i = 0; i < list.length; i++) if (list[i].id === art.id) { list[i] = art; found = true; }
  if (!found) return false;
  return officeStoreAll(list);
}
function officeValidate(a) {
  return !!a && typeof a.id === "string" && a.id.length > 0
    && (a.type === "document" || a.type === "table" || a.type === "slides")
    && typeof a.title === "string" && a.title.length <= 200
    && !!a.data && typeof a.data === "object"
    && typeof a.rev === "number" && a.rev >= 1;
}
function officeLoadAll() {
  try {
    if (typeof localStorage === "undefined") return [];
    var r = JSON.parse(localStorage.getItem(OFFICE_KEY) || "[]");
    return Array.isArray(r) ? r.filter(officeValidate) : [];
  } catch (e) { return []; }
}
function officeStoreAll(list) {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(OFFICE_KEY, JSON.stringify(list));
    return true;
  } catch (e) { return false; }
}
// Save (upsert). rev increments; the previous data is kept as prev
// for one-step undo. Eviction: oldest first, over 20 items or over
// 100 KB while more than one artifact remains.
function officeSave(a) {
  if (!officeValidate(a)) return false;
  var list = officeLoadAll().filter(function (x) { return x.id !== a.id; });
  var old = officeLoad(a.id);
  if (old) a.prev = { data: old.data, rev: old.rev, title: old.title };
  a.rev = (old ? old.rev : 0) + 1;
  a.updated = Date.now();
  list.unshift(a);
  if (list.length > OFFICE_MAX) list.length = OFFICE_MAX;
  while (list.length > 1 && JSON.stringify(list).length > OFFICE_MAX_BYTES) list.pop();
  return officeStoreAll(list);
}
function officeLoad(id) {
  var list = officeLoadAll();
  for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}
function officeDelete(id) {
  return officeStoreAll(officeLoadAll().filter(function (x) { return x.id !== id; }));
}
function officeUndo(id) {
  var a = officeLoad(id);
  if (!a || !a.prev) return false;
  a.data = a.prev.data;
  a.rev = a.prev.rev;
  a.title = a.prev.title;
  a.prev = null;
  a.updated = Date.now();
  var list = officeLoadAll().filter(function (x) { return x.id !== id; });
  list.unshift(a);
  return officeStoreAll(list);
}
function officeByConv(convId) {
  return officeLoadAll().filter(function (a) { return a.convId === convId; });
}
function officeLatest(convId) {
  var list = officeByConv(convId);
  return list.length ? list[0] : null;
}
function officeFileName(a, ext) {
  return (a.title || "دفتر").replace(/[\\/:*?"<>|]/g, "").slice(0, 40) + "." + ext;
}
function officeToJson(a) {
  return JSON.stringify({ id: a.id, type: a.type, v: a.v, rev: a.rev,
    updated: a.updated, title: a.title, data: a.data }, null, 2);
}
