"use strict";

// 跳转页基址。可只写域名：默认 https，写了 http:// 才用 http；没写路径补 /r.html。

function hasHttpScheme(s) {
    const i = s.indexOf("://");
    if (i <= 0 || i > 8) return false;
    const scheme = s.slice(0, i).toLowerCase();
    return scheme === "http" || scheme === "https";
}

function expandBase(raw) {
    if (raw == null) return "";
    let s = String(raw).trim();
    while (s.endsWith("?") || s.endsWith("&") || s.endsWith("#")) {
        s = s.slice(0, -1).trim();
    }
    if (!s) return "";
    if (s.indexOf("?") >= 0 || s.indexOf("#") >= 0) return null;
    let url;
    try {
        url = new URL(hasHttpScheme(s) ? s : "https://" + s);
    } catch (e) {
        return null;
    }
    const scheme = url.protocol.replace(":", "").toLowerCase();
    if (scheme !== "http" && scheme !== "https") return null;
    if (!url.hostname) return null;
    let path = url.pathname || "";
    if (!path || path === "/") path = "/r.html";
    let host = url.hostname;
    if (host.indexOf(":") >= 0 && host.charAt(0) !== "[") host = "[" + host + "]";
    const port = url.port ? ":" + url.port : "";
    return scheme + "://" + host + port + path;
}

function validateBase(base) {
    if (base == null || !String(base).trim()) return "请填写跳转页地址";
    const expanded = expandBase(base);
    if (expanded) return null;
    if (String(base).indexOf("?") >= 0 || String(base).indexOf("#") >= 0) return "基址不要自带 ?参数或 #";
    return "跳转页地址无效";
}

function isPrivateUrl(lan) {
    let host = "";
    try {
        host = new URL(lan).hostname.toLowerCase();
    } catch (e) {
        return false;
    }
    if (host.charAt(0) === "[" && host.endsWith("]")) host = host.slice(1, -1);
    if (host === "localhost" || host === "::1" || host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) {
        return true;
    }
    const parts = host.split(".");
    if (parts.length !== 4) return false;
    const n = parts.map((x) => Number(x));
    if (n.some((x) => !Number.isInteger(x) || x < 0 || x > 255)) return false;
    if (n[0] === 10 || n[0] === 127) return true;
    if (n[0] === 192 && n[1] === 168) return true;
    if (n[0] === 172 && n[1] >= 16 && n[1] <= 31) return true;
    return n[0] === 169 && n[1] === 254;
}

function wrap(base, target) {
    const b = expandBase(base);
    if (!b) return null;
    return b + "?u=" + encodeURIComponent(target);
}

// 关着或不是内网地址：原样。开着但基址无效：null。
function forQr(enabled, base, lanPageUrl) {
    if (!lanPageUrl) return lanPageUrl;
    if (!enabled) return lanPageUrl;
    if (validateBase(base)) return null;
    if (!isPrivateUrl(lanPageUrl)) return lanPageUrl;
    return wrap(base, lanPageUrl);
}

module.exports = { expandBase, validateBase, wrap, forQr };
