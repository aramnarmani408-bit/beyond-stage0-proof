const workspaceState = { capability: null, mode: null, status: null, startedAt: 0, verified: false };
const WS_KEY = "beyondx-workspaces-v1";
// Phase 2: the workspace status line style (moved from index.html).
var WS_CSS = "#workspaceStatus{color:var(--gd);font-size:13px}";
if (typeof document !== "undefined" && document.head && !document.getElementById("wsStyle")) {
  var wsst = document.createElement("style");
  wsst.id = "wsStyle";
  wsst.textContent = WS_CSS;
  document.head.appendChild(wsst);
}
function saveWorkspace() {
    try {
        if (typeof localStorage === "undefined") return;
        if (!workspaceState.capability) { localStorage.removeItem(WS_KEY); return; }
        localStorage.setItem(WS_KEY, JSON.stringify(workspaceState));
    } catch (e) { /* storage unavailable — the workspace still works */ }
}
function loadWorkspace() {
    try {
        if (typeof localStorage === "undefined") return false;
        const raw = localStorage.getItem(WS_KEY);
        if (!raw) return false;
        const s = JSON.parse(raw);
        if (!s || !s.capability || !CAPABILITIES[s.capability]) return false;
        workspaceState.capability = s.capability;
        workspaceState.mode = s.mode || null;
        workspaceState.status = s.status || null;
        workspaceState.startedAt = s.startedAt || 0;
        workspaceState.verified = s.verified === true;
        return true;
    } catch (e) { return false; }
}
function setWorkspaceStatus(status) {
    workspaceState.status = status;
    const el = document.getElementById("workspaceStatus");
    if (el) {
        if (!workspaceState.capability) { el.textContent = ""; }
        else {
            el.textContent = "کارځای: " + CAPABILITIES[workspaceState.capability].name
                + " — " + (WS_LABELS[status] || status);
        }
    }
    saveWorkspace();
    if (typeof renderNeon === "function") renderNeon();
}
function verifyCapability(cap) {
    if (cap === "school") {
        if (!quizWords || quizWords.length === 0) return { ok: false, missing: "quizWords" };
        return { ok: true, missing: null };
    }
    var names = ["islamic", "books", "images", "voice", "games", "polyglot", "programming", "mobile", "lesson", "math", "design", "training", "codews", "decision", "doc", "filews", "ornate"];
    if (names.indexOf(cap) === -1) return { ok: false, missing: "unknown" };
    // #208: typeof-guard each builder. A bare table literal throws
    // ReferenceError for any group not loaded yet, so verification
    // could never pass until ALL groups had loaded.
    var table = { islamic: typeof buildIslamicPanel, books: typeof buildBooksPanel, images: typeof buildImagesPanel, voice: typeof buildVoicePanel, games: typeof buildGamesPanel, polyglot: typeof buildLanguagePanel, programming: typeof buildCodePanel, mobile: typeof buildMobilePanel, lesson: typeof buildLessonPanel, math: typeof buildMathPanel, design: typeof buildDesignPanel, training: typeof buildTrainPanel, codews: typeof buildCodeWsPanel, decision: typeof buildDecisionPanel, doc: typeof buildDocWsPanel, filews: typeof buildFileWsPanel, ornate: typeof buildOrnatePanel };
    if (table[cap] === "function") return { ok: true, missing: null };
    return { ok: false, missing: cap === "polyglot" ? "language" : cap };
}
function activateWorkspace(cap, mode) {
    workspaceState.capability = cap;
    workspaceState.mode = mode;
    workspaceState.startedAt = Date.now();
    workspaceState.verified = false;
    setWorkspaceStatus("requested");
    setWorkspaceStatus("analyzing");
    setWorkspaceStatus("activating");
    setWorkspaceStatus("testing");
    const v = verifyCapability(cap);
    if (!v.ok) {
        setWorkspaceStatus("verification-failed");
        addMessage("د " + CAPABILITIES[cap].name + " سیستم تایید ناکام شو — اړین معلومات نشته.", "ai");
        return false;
    }
    workspaceState.verified = true;
    setWorkspaceStatus("ready");
    return true;
}
function closeWorkspace() {
    workspaceState.capability = null;
    workspaceState.mode = null;
    workspaceState.status = null;
    workspaceState.verified = false;
    const el = document.getElementById("workspaceStatus");
    if (el) el.textContent = "";
    saveWorkspace();
    showPanel("chat");
    addMessage("کارځای بند شو — ستا پرمختګ خوندي دی.", "ai");
}

