"use strict";

// 网页短码：8 位数字，和 App PIN 无关。错码过多写入网页黑名单。

const FAIL_MAX = 8;
const FAIL_WINDOW_MS = 60 * 1000;
const fails = new Map();

function newCode() {
    let s = "";
    for (let i = 0; i < 8; i++) {
        s += String(require("crypto").randomInt(10));
    }
    return s;
}

function looksCode(raw) {
    return typeof raw === "string" && /^\d{8}$/.test(raw);
}

function hostOf(host) {
    return String(host || "").trim().toLowerCase().replace(/^::ffff:/, "");
}

function clearFails(host) {
    const h = hostOf(host);
    if (h) {
        fails.delete(h);
    }
}

function sweep(now) {
    if (fails.size < 64) {
        return;
    }
    for (const [k, v] of fails) {
        if (now - v.start >= FAIL_WINDOW_MS) {
            fails.delete(k);
        }
    }
}

/** 记一次错码。达到上限则拉黑并返回 true。 */
function noteFailAndMaybeBlacklist(host) {
    const h = hostOf(host);
    if (!h) {
        return false;
    }
    const now = Date.now();
    sweep(now);
    let bucket = fails.get(h);
    if (!bucket || now - bucket.start >= FAIL_WINDOW_MS) {
        bucket = { start: now, count: 1 };
    } else {
        bucket.count += 1;
    }
    fails.set(h, bucket);
    if (bucket.count < FAIL_MAX) {
        return false;
    }
    fails.delete(h);
    const sendPrefs = require("./sendPrefs");
    const list = sendPrefs.readWebBlacklist();
    if (!list.includes(h)) {
        list.push(h);
        sendPrefs.writeWebBlacklist(list);
    }
    return true;
}

module.exports = { newCode, looksCode, clearFails, noteFailAndMaybeBlacklist };
