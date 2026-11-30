function pashtoDigits(n) {
    const map = { "0": "۰", "1": "۱", "2": "۲", "3": "۳", "4": "۴", "5": "۵", "6": "۶", "7": "۷", "8": "۸", "9": "۹" };
    return String(n).split("").map(function (c) { return map[c] || c; }).join("");
}
function isBuildWord(q) {
    return q.indexOf("جوړ") !== -1 || q.indexOf("سیستم") !== -1
        || q.indexOf("راکړه") !== -1 || q.indexOf("غواړم") !== -1;
}
function isCapabilityQuestion(q) {
    return q.indexOf("څه کولی شې") !== -1 || q.indexOf("ستا وړتیاوې") !== -1
        || q.indexOf("څه شیان کولی شې") !== -1;
}
function isIslamicRequest(q) {
    return q.indexOf("قرآن") !== -1 || q.indexOf("حدیث") !== -1
        || q.indexOf("سورت") !== -1 || q.indexOf("آیت") !== -1
        || q.indexOf("اسلامي") !== -1 || q.indexOf("لمونځ") !== -1
        || q.indexOf("روژه") !== -1 || q.indexOf("زکات") !== -1
        || q.indexOf("فتوا") !== -1;
}
function isBooksRequest(q) {
    return q.indexOf("کتاب") !== -1 || q.indexOf("ولوله") !== -1
        || q.indexOf("لوستل") !== -1;
}
function isBookQuestion(q) {
    var l = q.toLowerCase();
    var words = ["څه", "څوک", "ولې", "څنګه", "؟", "?", "who", "what", "why", "how"];
    for (var i = 0; i < words.length; i++) if (q.indexOf(words[i]) !== -1 || l.indexOf(words[i]) !== -1) return true;
    return false;
}
function analyzeIntent(q) {
    if (isSchoolRequest(q)) return { capability: "school", mode: "temporary" };
    if (isLanguageRequest(q)) return { capability: "polyglot", mode: "temporary" };
    if (isIslamicRequest(q)) return { capability: "islamic", mode: "temporary" };
    if (isBooksRequest(q)) return { capability: "books", mode: "temporary" };
    if (isImagesRequest(q)) return { capability: "images", mode: "temporary" };
    if (isVoiceRequest(q)) return { capability: "voice", mode: "temporary" };
    if (isGamesRequest(q)) return { capability: "games", mode: "temporary" };
    if (isProgrammingRequest(q)) return { capability: "programming", mode: "full" };
    if (isMobileRequest(q)) return { capability: "mobile", mode: "temporary" };
    if (q.indexOf("ځواب") !== -1 || q.indexOf("څه شی دی") !== -1 || q.indexOf("څه دی") !== -1 || q.indexOf("ووایه") !== -1) return { capability: "chat", mode: "inline" };
    if (isBuildWord(q)) {
        if (q.indexOf("لوب") !== -1) return { capability: "games", mode: "temporary" };
        if (q.indexOf("کوډ") !== -1 || q.indexOf("پروګرام") !== -1 || q.indexOf("اپلیکیشن") !== -1) return { capability: "programming", mode: "full" };
        if (q.indexOf("موبایل") !== -1 || q.indexOf("تلیفون") !== -1) return { capability: "mobile", mode: "temporary" };
        if (q.indexOf("3D") !== -1 || q.indexOf("درې بعدي") !== -1) return { capability: "neon", mode: "full" };
        if (q.indexOf("ژب") !== -1 || q.indexOf("ترجم") !== -1) return { capability: "polyglot", mode: "temporary" };
    }
    return { capability: "chat", mode: "inline" };
}
// Living-courses engine link (X-connection, 2026-11-30): the Lovable
// engine builds the course itself via the gateway; X only hands the
// user to it, from the answer chat, on a course request. No topic
// param — the engine does not read one; the user types the topic there.
var COURSE_ENGINE_URL = "https://zhwndyk-0focm6x.runable.site";
function isCourseRequest(q) {
    if (!q || typeof q !== "string") return false;
    if (q.indexOf("کورس") !== -1) return true;
    if (q.toLowerCase().indexOf("course") !== -1) return true;
    if (q.indexOf("درس") !== -1) return true;
    if (q.indexOf("زده کړه") !== -1 || q.indexOf("زده کړم") !== -1) return true;
    if (q.indexOf("لوست") !== -1 && q.indexOf("لوستل") === -1) return true;
    return false;
}
function courseLinkShow(q, a) {
    if (typeof sceneVideoShow === "function") sceneVideoShow(q, a);
    if (!isCourseRequest(q)) return false;
    var chatArea = document.getElementById("chatArea");
    if (!chatArea) return false;
    var box = wsEl("div", "");
    box.id = "courseLink";
    var a = document.createElement("a");
    a.href = COURSE_ENGINE_URL;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "په ژوندي کورس کې یې خلاص کړه";
    box.appendChild(a);
    chatArea.appendChild(box);
    return true;
}

