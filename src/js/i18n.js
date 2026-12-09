import { ref } from "vue";
import { M, PREFIX_KEYS } from "./lang/messages.js";

/** 界面语言。默认中文，不跟随系统。文案在 lang/messages.js。 */
export const uiLang = ref("zh");

export function t(key) {
    const row = M[key];
    if (!row) return key;
    if (uiLang.value === "en" && row.en) return row.en;
    return row.zh || key;
}

export function applyUiLang(lang) {
    uiLang.value = lang === "en" ? "en" : "zh";
}

const byZh = new Map();
for (const key of Object.keys(M)) {
    const zh = M[key].zh;
    if (zh) byZh.set(zh, key);
}

function enOf(key) {
    const row = M[key];
    return row && row.en ? row.en : "";
}

function zhOf(key) {
    const row = M[key];
    return row && row.zh ? row.zh : "";
}

/** 节点层仍抛中文。弹窗显示前过一遍。 */
export function user(raw) {
    if (raw == null) return "";
    const s = String(raw);
    if (uiLang.value !== "en" || !s) return s;
    const exact = byZh.get(s);
    if (exact && M[exact].en) return M[exact].en;
    for (const key of PREFIX_KEYS) {
        const zh = zhOf(key);
        if (zh && s.startsWith(zh)) return enOf(key) + s.slice(zh.length);
    }
    if (s.startsWith("端口 ") && s.includes("无法监听")) {
        const port = s.slice("端口 ".length).split(" ")[0];
        return enOf("p_port_listen").replace("{0}", port);
    }
    if (s.startsWith("端口 ") && s.includes("已被占用")) {
        const port = s.slice("端口 ".length).split(" ")[0];
        return enOf("p_port_busy").replace("{0}", port);
    }
    if (s.startsWith("探测端口 ") && s.endsWith(" 已被占用")) {
        const port = s.slice("探测端口 ".length, -" 已被占用".length);
        return enOf("p_disco_busy").replace("{0}", port);
    }
    if (s.startsWith("探测端口 ") && s.endsWith(" 打不开")) {
        const port = s.slice("探测端口 ".length, -" 打不开".length);
        return enOf("p_disco_open").replace("{0}", port);
    }
    if (s.startsWith(zhOf("p_allowed"))) {
        return s.replace(zhOf("p_allowed"), enOf("p_allowed"))
            .replace(zhOf("p_open_paren"), enOf("p_open_paren"))
            .replace(zhOf("p_close_paren"), enOf("p_close_paren"));
    }
    if (s.startsWith(zhOf("p_added")) && s.includes("个文件夹")) {
        return s.replace(zhOf("p_added"), enOf("p_added"))
            .replace(zhOf("p_folders"), enOf("p_folders"))
            .replace(zhOf("p_files_end"), enOf("p_files_end"));
    }
    if (s.startsWith(zhOf("p_added")) && s.includes("个文件")) {
        return enOf("p_added") + s.slice(zhOf("p_added").length)
            .replace(zhOf("p_files"), enOf("p_files"))
            .replace(zhOf("p_skip"), enOf("p_skip"));
    }
    if (s.includes(zhOf("p_empty"))) {
        return s.replace(zhOf("p_empty"), enOf("p_empty"));
    }
    if (s.startsWith(zhOf("p_web_stop"))) return enOf("p_web_stop") + s.slice(zhOf("p_web_stop").length);
    if (s.startsWith(zhOf("p_phone_stop"))) return enOf("p_phone_stop") + s.slice(zhOf("p_phone_stop").length);
    if (s.includes(zhOf("p_sent_to")) && s.endsWith(zhOf("p_devices"))) {
        return s.replace(zhOf("p_sent_to"), enOf("p_sent_to")).replace(zhOf("p_devices"), enOf("p_devices"));
    }
    if (s.endsWith(zhOf("p_sent"))) return s.slice(0, -zhOf("p_sent").length) + enOf("p_sent");
    if (s.startsWith(zhOf("p_sent_n")) && s.endsWith(zhOf("p_n_files"))) {
        const n = s.slice(zhOf("p_sent_n").length, -zhOf("p_n_files").length);
        return enOf("p_sent_n") + n + enOf("p_n_files");
    }
    const colon = s.indexOf("：");
    if (colon > 0) {
        const right = user(s.slice(colon + 1));
        if (right !== s.slice(colon + 1)) return s.slice(0, colon) + ": " + right;
    }
    return s;
}

export function helpBody(version) {
    return t("help_body").split("{v}").join(version || "");
}
