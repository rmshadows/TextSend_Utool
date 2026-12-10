import { getDefaultIpAddr } from "./tsc.js";

/** uTools dbStorage 设置（经 preload 暴露的 window API） */

export function getAutoStartServer() {
    if (typeof window.getAutoStartServer === "function") {
        return !!window.getAutoStartServer();
    }
    return false;
}

export function setAutoStartServer(v) {
    if (typeof window.setAutoStartServer === "function") {
        window.setAutoStartServer(!!v);
    }
}

export function getSavedListenIp() {
    if (typeof window.getListenIp === "function") {
        return String(window.getListenIp() || "").trim();
    }
    return "";
}

export function setSavedListenIp(ip) {
    const s = String(ip || "").trim();
    if (s && typeof window.setListenIp === "function") {
        window.setListenIp(s);
    }
}

export function getSavedListenPort() {
    if (typeof window.getListenPort === "function") {
        const n = Number(window.getListenPort());
        if (Number.isFinite(n) && n >= 1 && n <= 65535) {
            return n;
        }
    }
    return 54300;
}

export function setSavedListenPort(port) {
    const n = Number(port);
    if (Number.isFinite(n) && n >= 1 && n <= 65535 && typeof window.setListenPort === "function") {
        window.setListenPort(n);
    }
}

/** 优先用保存的 IP；不在当前网卡列表则回退启发式默认 */
export function resolveListenIp(ipList) {
    const list = Array.isArray(ipList) ? ipList : [];
    const vals = list.map((x) => String(x.value || x));
    const saved = getSavedListenIp();
    if (saved && vals.includes(saved)) {
        return saved;
    }
    return getDefaultIpAddr(list);
}

export function isValidPin(pin) {
    return /^\d{8}$/.test(String(pin || "").trim());
}

export function getCustomPinEnabled() {
    if (typeof window.getCustomPinEnabled === "function") {
        return !!window.getCustomPinEnabled();
    }
    return false;
}

export function setCustomPinEnabled(v) {
    if (typeof window.setCustomPinEnabled === "function") {
        window.setCustomPinEnabled(!!v);
    }
}

export function getCustomPin() {
    if (typeof window.getCustomPin === "function") {
        const pin = String(window.getCustomPin() || "").trim();
        return isValidPin(pin) ? pin : "";
    }
    return "";
}

export function setCustomPin(pin) {
    const s = String(pin || "").trim();
    if (s && !isValidPin(s)) {
        return false;
    }
    if (typeof window.setCustomPin === "function") {
        return window.setCustomPin(s) !== false;
    }
    return false;
}

export function getLanDiscover() {
    if (typeof window.getLanDiscover === "function") {
        return !!window.getLanDiscover();
    }
    return false;
}

export function setLanDiscover(v) {
    if (typeof window.setLanDiscover === "function") {
        window.setLanDiscover(!!v);
    }
}

export function getLanDiscoverPause() {
    if (typeof window.getLanDiscoverPause === "function") {
        return !!window.getLanDiscoverPause();
    }
    return true;
}

export function setLanDiscoverPause(v) {
    if (typeof window.setLanDiscoverPause === "function") {
        window.setLanDiscoverPause(!!v);
    }
}

export function getLanDiscoverAnnounce() {
    if (typeof window.getLanDiscoverAnnounce === "function") {
        return !!window.getLanDiscoverAnnounce();
    }
    return true;
}

export function setLanDiscoverAnnounce(v) {
    if (typeof window.setLanDiscoverAnnounce === "function") {
        window.setLanDiscoverAnnounce(!!v);
    }
}

export function getLanDiscoverAuto() {
    if (typeof window.getLanDiscoverAuto === "function") {
        return !!window.getLanDiscoverAuto();
    }
    return true;
}

export function setLanDiscoverAuto(v) {
    if (typeof window.setLanDiscoverAuto === "function") {
        window.setLanDiscoverAuto(!!v);
    }
}

export function getLanDiscoverPortFollow() {
    if (typeof window.getLanDiscoverPortFollow === "function") {
        return !!window.getLanDiscoverPortFollow();
    }
    return true;
}

export function setLanDiscoverPortFollow(v) {
    if (typeof window.setLanDiscoverPortFollow === "function") {
        window.setLanDiscoverPortFollow(!!v);
    }
}

export function getLanDiscoverPort() {
    if (typeof window.getLanDiscoverPort === "function") {
        const n = Number(window.getLanDiscoverPort());
        if (Number.isFinite(n) && n >= 1 && n <= 65535) {
            return n;
        }
    }
    return 54300;
}

export function setLanDiscoverPort(port) {
    const n = Number(port);
    if (!Number.isFinite(n) || n < 1 || n > 65535) {
        return false;
    }
    if (typeof window.setLanDiscoverPort === "function") {
        return window.setLanDiscoverPort(n) !== false;
    }
    return false;
}

export function getMaxClients() {
    if (typeof window.getMaxClients === "function") {
        const n = Number(window.getMaxClients());
        if (Number.isFinite(n) && n >= 1 && n <= 64) {
            return n;
        }
    }
    return 7;
}

export function setMaxClients(n) {
    if (typeof window.setMaxClients === "function") {
        return window.setMaxClients(n) !== false;
    }
    return false;
}

export function getAuthRatePerMin() {
    if (typeof window.getAuthRatePerMin === "function") {
        const n = Number(window.getAuthRatePerMin());
        if (Number.isFinite(n) && n >= 1 && n <= 60) {
            return n;
        }
    }
    return 3;
}

export function setAuthRatePerMin(n) {
    if (typeof window.setAuthRatePerMin === "function") {
        return window.setAuthRatePerMin(n) !== false;
    }
    return false;
}

export function getAuthCooldownSec() {
    if (typeof window.getAuthCooldownSec === "function") {
        const n = Number(window.getAuthCooldownSec());
        if (Number.isFinite(n) && n >= 0 && n <= 86400) {
            return n;
        }
    }
    return 10;
}

export function setAuthCooldownSec(n) {
    if (typeof window.setAuthCooldownSec === "function") {
        return window.setAuthCooldownSec(n) !== false;
    }
    return false;
}

export function getAuthBlacklistText() {
    if (typeof window.getAuthBlacklistText === "function") {
        return String(window.getAuthBlacklistText() || "");
    }
    return "";
}

export function setAuthBlacklistText(text) {
    if (typeof window.setAuthBlacklistText === "function") {
        window.setAuthBlacklistText(text);
    }
}

export function getSendTargetIndex() {
    if (typeof window.getSendTargetIndex === "function") {
        const n = Number(window.getSendTargetIndex());
        return n === 1 || n === 2 ? n : 0;
    }
    return 2;
}

export function setSendTargetIndex(index) {
    if (typeof window.setSendTargetIndex === "function") {
        window.setSendTargetIndex(index);
    }
}

export function getWebAppExclusive() {
    if (typeof window.getWebAppExclusive === "function") {
        return !!window.getWebAppExclusive();
    }
    return false;
}

export function setWebAppExclusive(v) {
    if (typeof window.setWebAppExclusive === "function") {
        window.setWebAppExclusive(!!v);
    }
}

export function getWebBounceEnabled() {
    if (typeof window.getWebBounceEnabled === "function") {
        return !!window.getWebBounceEnabled();
    }
    return false;
}

export function setWebBounceEnabled(v) {
    if (typeof window.setWebBounceEnabled === "function") {
        window.setWebBounceEnabled(!!v);
    }
}

export function getWebBounceBase() {
    if (typeof window.getWebBounceBase === "function") {
        return String(window.getWebBounceBase() || "");
    }
    return "";
}

export function setWebBounceBase(raw) {
    if (typeof window.setWebBounceBase === "function") {
        return window.setWebBounceBase(raw);
    }
    return String(raw || "").trim();
}

// null 表示写不出来；空串表示没填。
export function expandWebBounceBase(raw) {
    if (typeof window.expandWebBounceBase === "function") {
        const v = window.expandWebBounceBase(raw);
        return v == null ? null : String(v);
    }
    return String(raw || "").trim();
}

export function getWebShortCodeEnabled() {
    return typeof window.getWebShortCodeEnabled === "function" && !!window.getWebShortCodeEnabled();
}

export function setWebShortCodeEnabled(v) {
    if (typeof window.setWebShortCodeEnabled === "function") {
        window.setWebShortCodeEnabled(!!v);
    }
}

export function getWebShortCodeRotate() {
    return typeof window.getWebShortCodeRotate === "function" && !!window.getWebShortCodeRotate();
}

export function setWebShortCodeRotate(v) {
    if (typeof window.setWebShortCodeRotate === "function") {
        window.setWebShortCodeRotate(!!v);
    }
}

export function getWebShortCodeRotateSec() {
    const n = typeof window.getWebShortCodeRotateSec === "function" ? Number(window.getWebShortCodeRotateSec()) : 180;
    return Number.isInteger(n) && n >= 10 && n <= 1800 ? n : 180;
}

export function setWebShortCodeRotateSec(sec) {
    if (typeof window.setWebShortCodeRotateSec === "function") {
        return !!window.setWebShortCodeRotateSec(sec);
    }
    return false;
}

export function getWebShortCodeRotateUnit() {
    return typeof window.getWebShortCodeRotateUnit === "function" && window.getWebShortCodeRotateUnit() === "min" ? "min" : "sec";
}

export function setWebShortCodeRotateUnit(unit) {
    if (typeof window.setWebShortCodeRotateUnit === "function") {
        window.setWebShortCodeRotateUnit(unit === "min" ? "min" : "sec");
    }
}

export function getAppPinRotateSyncWeb() {
    return typeof window.getAppPinRotateSyncWeb === "function" && !!window.getAppPinRotateSyncWeb();
}

export function setAppPinRotateSyncWeb(on) {
    if (typeof window.setAppPinRotateSyncWeb === "function") {
        window.setAppPinRotateSyncWeb(!!on);
    }
}

export function getAppPinRotate() {
    return typeof window.getAppPinRotate === "function" && !!window.getAppPinRotate();
}

export function setAppPinRotate(v) {
    if (typeof window.setAppPinRotate === "function") {
        window.setAppPinRotate(!!v);
    }
}

export function getAppPinRotateSec() {
    const n = typeof window.getAppPinRotateSec === "function" ? Number(window.getAppPinRotateSec()) : 30;
    return Number.isInteger(n) && n >= 10 && n <= 1800 ? n : 30;
}

export function getAppPinRotateUnit() {
    return typeof window.getAppPinRotateUnit === "function" && window.getAppPinRotateUnit() === "min" ? "min" : "sec";
}

export function setAppPinRotateUnit(unit) {
    if (typeof window.setAppPinRotateUnit === "function") {
        window.setAppPinRotateUnit(unit === "min" ? "min" : "sec");
    }
}

export function setAppPinRotateSec(sec) {
    if (typeof window.setAppPinRotateSec === "function") {
        return !!window.setAppPinRotateSec(sec);
    }
    return false;
}

export function getWebBlacklistText() {
    if (typeof window.getWebBlacklistText === "function") {
        return String(window.getWebBlacklistText() || "");
    }
    return "";
}

export function setWebBlacklistText(text) {
    if (typeof window.setWebBlacklistText === "function") {
        window.setWebBlacklistText(text);
    }
}

export function getRememberClientConnection() {
    if (typeof window.getRememberClientConnection === "function") {
        return !!window.getRememberClientConnection();
    }
    return false;
}

export function setRememberClientConnection(v) {
    if (typeof window.setRememberClientConnection === "function") {
        window.setRememberClientConnection(!!v);
    }
}

export function formatSavedClientRaw() {
    if (typeof window.formatSavedClientRaw === "function") {
        return String(window.formatSavedClientRaw() || "").trim();
    }
    return "";
}

export function saveClientConnectionFromRaw(raw) {
    if (typeof window.trySaveClientConnection === "function") {
        window.trySaveClientConnection(raw);
    }
}

export function getUiLang() {
    if (typeof window.getUiLang === "function") {
        return window.getUiLang() === "en" ? "en" : "zh";
    }
    return "zh";
}

export function setUiLang(lang) {
    if (typeof window.setUiLang === "function") {
        window.setUiLang(lang === "en" ? "en" : "zh");
    }
}

export function prefillClientConnectionIfNeeded(setInput) {
    if (typeof setInput !== "function" || !getRememberClientConnection()) {
        return;
    }
    const raw = formatSavedClientRaw();
    if (raw) {
        setInput(raw);
    }
}
