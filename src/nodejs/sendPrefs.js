"use strict";

/**
 * 发送目标与兼容互斥。和电脑端 UserConfig.sendTarget / webAppExclusive 对齐。
 * 只在 uTools preload 里用（依赖 utools.dbStorage）。
 */
const profile = require("./profile");
const webBridge = require("./webbridge/server");
const webBounce = require("./webBounce");

function getSendTarget() {
    const v = utools.dbStorage.getItem("textsend.sendTarget");
    if (v === "web" || v === "app" || v === "all") {
        return v;
    }
    return "all";
}

function setSendTarget(v) {
    const next = v === "web" || v === "app" || v === "all" ? v : "all";
    utools.dbStorage.setItem("textsend.sendTarget", next);
    return next;
}

function getSendTargetIndex() {
    const t = getSendTarget();
    if (t === "web") {
        return 1;
    }
    if (t === "all") {
        return 2;
    }
    return 0;
}

function setSendTargetIndex(index) {
    return setSendTarget(index === 1 ? "web" : (index === 2 ? "all" : "app"));
}

function getWebAppExclusive() {
    const v = utools.dbStorage.getItem("textsend.webAppExclusive");
    return v === true || v === 1 || v === "1" || v === "true";
}

function setWebAppExclusive(on) {
    if (on) {
        utools.dbStorage.setItem("textsend.webAppExclusive", 1);
    } else {
        utools.dbStorage.removeItem("textsend.webAppExclusive");
    }
}

function isWebBounceEnabled() {
    const v = utools.dbStorage.getItem("textsend.webBounce");
    return v === true || v === 1 || v === "1" || v === "true";
}

function setWebBounceEnabled(on) {
    if (on) {
        utools.dbStorage.setItem("textsend.webBounce", 1);
    } else {
        utools.dbStorage.removeItem("textsend.webBounce");
    }
}

function getWebBounceBase() {
    const v = utools.dbStorage.getItem("textsend.webBounceBase");
    return typeof v === "string" ? v : "";
}

// 存补全后的地址。写不出来返回 false，空串表示清掉。
function setWebBounceBase(raw) {
    const expanded = webBounce.expandBase(raw);
    if (expanded == null) {
        return false;
    }
    if (expanded) {
        utools.dbStorage.setItem("textsend.webBounceBase", expanded);
    } else {
        utools.dbStorage.removeItem("textsend.webBounceBase");
    }
    return expanded;
}

function bounceForQr(lanPageUrl) {
    return webBounce.forQr(isWebBounceEnabled(), getWebBounceBase(), lanPageUrl);
}

function flagOn(key) {
    const v = utools.dbStorage.getItem(key);
    return v === true || v === 1 || v === "1" || v === "true";
}

function setFlag(key, on) {
    if (on) {
        utools.dbStorage.setItem(key, 1);
    } else {
        utools.dbStorage.removeItem(key);
    }
}

function boundedInt(raw, fallback, min, max) {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < min || n > max) {
        return fallback;
    }
    return n;
}

function isWebShortCodeEnabled() {
    return flagOn("textsend.webShortCode");
}

function setWebShortCodeEnabled(on) {
    setFlag("textsend.webShortCode", !!on);
}

function isWebShortCodeRotateSaved() {
    return flagOn("textsend.webShortCodeRotate");
}

function isWebShortCodeRotate() {
    return isWebShortCodeEnabled() && isWebShortCodeRotateSaved();
}

function setWebShortCodeRotate(on) {
    setFlag("textsend.webShortCodeRotate", !!on);
}

function getWebShortCodeRotateSec() {
    return boundedInt(utools.dbStorage.getItem("textsend.webShortCodeRotateSec"), 180, 10, 1800);
}

function setWebShortCodeRotateSec(sec) {
    const n = boundedInt(sec, 0, 10, 1800);
    if (!n) {
        return false;
    }
    utools.dbStorage.setItem("textsend.webShortCodeRotateSec", n);
    return true;
}

function getWebShortCodeRotateUnit() {
    return utools.dbStorage.getItem("textsend.webShortCodeRotateUnit") === "min" ? "min" : "sec";
}

function setWebShortCodeRotateUnit(unit) {
    utools.dbStorage.setItem("textsend.webShortCodeRotateUnit", unit === "min" ? "min" : "sec");
}

function isAppPinRotateSyncWeb() {
    return flagOn("textsend.appPinRotateSyncWeb");
}

function setAppPinRotateSyncWeb(on) {
    setFlag("textsend.appPinRotateSyncWeb", !!on);
}

function getWebShortCodePeriodSec() {
    return isAppPinRotateSyncWeb() ? getAppPinRotateSec() : getWebShortCodeRotateSec();
}

function isCustomPinOn() {
    const v = utools.dbStorage.getItem("textsend.customPinEnabled");
    return v === true || v === 1 || v === "1" || v === "true";
}

function isAppPinRotateSaved() {
    return flagOn("textsend.appPinRotate");
}

function isAppPinRotate() {
    return isAppPinRotateSaved() && !isCustomPinOn();
}

function setAppPinRotate(on) {
    setFlag("textsend.appPinRotate", !!on && !isCustomPinOn());
}

function getAppPinRotateSec() {
    return boundedInt(utools.dbStorage.getItem("textsend.appPinRotateSec"), 30, 10, 1800);
}

function setAppPinRotateSec(sec) {
    const n = boundedInt(sec, 0, 10, 1800);
    if (!n) {
        return false;
    }
    utools.dbStorage.setItem("textsend.appPinRotateSec", n);
    return true;
}

function getAppPinRotateUnit() {
    return utools.dbStorage.getItem("textsend.appPinRotateUnit") === "min" ? "min" : "sec";
}

function setAppPinRotateUnit(unit) {
    utools.dbStorage.setItem("textsend.appPinRotateUnit", unit === "min" ? "min" : "sec");
}

function readWebBlacklist() {
    const raw = utools.dbStorage.getItem("textsend.webBlacklist");
    if (raw == null || raw === "") {
        return [];
    }
    return String(raw).split(/[,;\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
}

function writeWebBlacklist(list) {
    const uniq = [...new Set((list || []).map((s) => String(s).trim().toLowerCase()).filter(Boolean))];
    utools.dbStorage.setItem("textsend.webBlacklist", uniq.join(","));
    return uniq;
}

function getWebBlacklistText() {
    return readWebBlacklist().join("\n");
}

function setWebBlacklistText(text) {
    const list = String(text || "").split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
    return writeWebBlacklist(list);
}

function isWebBlacklisted(host) {
    const h = String(host || "").trim().toLowerCase().replace(/^::ffff:/, "");
    return !!h && readWebBlacklist().includes(h);
}

function appServerUp() {
    const s = profile.currentServer;
    return !!(s && s.running);
}

function appClientsAlive() {
    if (!appServerUp()) {
        return false;
    }
    const peers = profile.currentServer.peers || [];
    for (const p of peers) {
        if (p && p.isAlive && p.isAlive()) {
            return true;
        }
    }
    return false;
}

function webReady() {
    return webBridge.isRunning() && webBridge.hasSession();
}

/**
 * @returns {{ app: boolean, web: boolean, block: string|null }}
 */
function routeSend() {
    if (profile.currentClient && profile.currentClient.isAlive()) {
        return { app: true, web: false, block: null };
    }
    const appUp = appServerUp();
    const appClients = appClientsAlive();
    const web = webReady();
    const webProc = webBridge.isRunning();
    const target = getSendTarget();

    // 只发兼容：绝不走 App
    if (target === "web") {
        if (web) {
            return { app: false, web: true, block: null };
        }
        return { app: false, web: false, block: webProc ? "兼容模式会话已过期" : "兼容模式未开" };
    }

    // 只发 App：绝不走网页（没有客户端就提示，不再回落网页）
    if (target === "app") {
        if (appClients) {
            return { app: true, web: false, block: null };
        }
        if (!appUp) {
            return { app: false, web: false, block: "服务未运行" };
        }
        return { app: false, web: false, block: "没有已连接的客户端" };
    }

    // 发给所有：App 服务没开时仍可只发网页
    if (!appUp) {
        if (web) {
            return { app: false, web: true, block: null };
        }
        return { app: false, web: false, block: webProc ? "兼容模式会话已过期" : "服务未运行" };
    }
    if (!appClients && !web) {
        return { app: false, web: false, block: webProc ? "兼容模式会话已过期" : "没有已连接的客户端" };
    }
    return { app: appClients, web, block: null };
}

function resetDefaults() {
    utools.dbStorage.setItem("textsend.sendTarget", "all");
    utools.dbStorage.removeItem("textsend.webAppExclusive");
    utools.dbStorage.setItem("textsend.webBlacklist", "");
    utools.dbStorage.removeItem("textsend.webBounce");
    utools.dbStorage.removeItem("textsend.webBounceBase");
    utools.dbStorage.removeItem("textsend.webShortCode");
    utools.dbStorage.removeItem("textsend.webShortCodeRotate");
    utools.dbStorage.setItem("textsend.webShortCodeRotateSec", 180);
    utools.dbStorage.setItem("textsend.webShortCodeRotateUnit", "sec");
    utools.dbStorage.removeItem("textsend.appPinRotateSyncWeb");
    utools.dbStorage.removeItem("textsend.appPinRotate");
    utools.dbStorage.setItem("textsend.appPinRotateSec", 30);
    utools.dbStorage.setItem("textsend.appPinRotateUnit", "sec");
    utools.dbStorage.removeItem("textsend.uiLang");
}

function getUiLang() {
    const raw = utools.dbStorage.getItem("textsend.uiLang");
    return raw === "en" ? "en" : "zh";
}

function setUiLang(lang) {
    const next = lang === "en" ? "en" : "zh";
    if (next === "zh") {
        utools.dbStorage.removeItem("textsend.uiLang");
        return;
    }
    utools.dbStorage.setItem("textsend.uiLang", next);
}

module.exports = {
    getSendTarget,
    setSendTarget,
    getSendTargetIndex,
    setSendTargetIndex,
    getWebAppExclusive,
    setWebAppExclusive,
    isWebBounceEnabled,
    setWebBounceEnabled,
    getWebBounceBase,
    setWebBounceBase,
    bounceForQr,
    isWebShortCodeEnabled,
    setWebShortCodeEnabled,
    isWebShortCodeRotateSaved,
    isWebShortCodeRotate,
    setWebShortCodeRotate,
    getWebShortCodeRotateSec,
    setWebShortCodeRotateSec,
    getWebShortCodeRotateUnit,
    setWebShortCodeRotateUnit,
    isAppPinRotateSyncWeb,
    setAppPinRotateSyncWeb,
    getWebShortCodePeriodSec,
    isAppPinRotateSaved,
    isAppPinRotate,
    setAppPinRotate,
    getAppPinRotateSec,
    setAppPinRotateSec,
    getAppPinRotateUnit,
    setAppPinRotateUnit,
    readWebBlacklist,
    writeWebBlacklist,
    getWebBlacklistText,
    setWebBlacklistText,
    isWebBlacklisted,
    routeSend,
    webReady,
    resetDefaults,
    getUiLang,
    setUiLang,
};
