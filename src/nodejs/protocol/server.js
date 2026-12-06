"use strict";

const net = require("net");
const os = require("os");
const C = require("./constants");
const Pairing = require("./pairing");
const { TsPeer } = require("./peer");
const { AuthLimiter } = require("./authLimiter");
const lanAuthGate = require("./lanAuthGate");

function normalizeHost(addr) {
    let h = String(addr || "").trim();
    if (h.startsWith("[") && h.endsWith("]") && h.length > 2) {
        h = h.slice(1, -1);
    }
    if (h.toLowerCase().startsWith("::ffff:")) {
        h = h.slice(7);
    }
    return h.toLowerCase();
}

function isSelfHost(addr) {
    const h = normalizeHost(addr);
    if (!h) {
        return false;
    }
    if (h === "127.0.0.1" || h === "::1" || h === "localhost") {
        return true;
    }
    const ifs = os.networkInterfaces();
    for (const list of Object.values(ifs)) {
        for (const inf of list || []) {
            if (normalizeHost(inf.address) === h) {
                return true;
            }
        }
    }
    return false;
}

function localDeviceName() {
    const raw = String(os.hostname() || "").replace(/[\u0000-\u001f]/g, "").trim();
    return raw || "PC";
}

class TsServer {
    constructor(port, maxConnections, onText, onFileIo, pinOpts) {
        this.port = port;
        this.maxConnections = maxConnections || 1;
        this.onText = onText;
        this.onFileIo = onFileIo || null;
        const opts = pinOpts || {};
        this.material = Pairing.forSession(!!opts.customEnabled, opts.customPin || "");
        this.materialAt = Date.now();
        this.peers = [];
        this.limiter = new AuthLimiter();
        this.server = null;
        this.running = false;
        /** @type {Map<string, {psk: Buffer, expireAt: number}>} */
        this.lanGrants = new Map();
        /** @type {Map<string, string>} */
        this.clientNames = new Map();
    }

    listen() {
        const self = this;
        return new Promise((resolve, reject) => {
            const server = net.createServer({ pauseOnConnect: false });
            self.server = server;
            server.maxConnections = 512;
            server.on("connection", (sock) => self._onConnection(sock));
            server.on("error", (e) => {
                console.log("Log: server error " + e);
                self.running = false;
                reject(e);
            });
            server.listen(self.port, () => {
                self.running = true;
                const addr = server.address();
                if (addr && addr.port) {
                    self.port = addr.port;
                }
                console.log("Log: v1 server listen " + self.port);
                resolve();
            });
        });
    }

    _onConnection(sock) {
        const chunks = [];
        let settled = false;
        const take = () => {
            if (settled) {
                return;
            }
            settled = true;
            clearTimeout(timer);
            sock.off("data", onData);
            sock.off("error", onErr);
            const prefix = chunks.length ? Buffer.concat(chunks) : null;
            if (prefix && prefix.length >= 4
                && prefix[0] === 0x54 && prefix[1] === 0x53 && prefix[2] === 0x41 && prefix[3] === 0x31) {
                lanAuthGate.acceptTcp(sock, prefix);
                return;
            }
            this._beginSession(sock, prefix);
        };
        const onData = (chunk) => {
            chunks.push(chunk);
            const all = Buffer.concat(chunks);
            if (all.length < 4) {
                return;
            }
            take();
        };
        const onErr = () => {
            if (!settled) {
                settled = true;
                clearTimeout(timer);
                try {
                    sock.destroy();
                } catch (_e) {
                }
            }
        };
        const timer = setTimeout(take, 400);
        sock.on("data", onData);
        sock.on("error", onErr);
    }

    _beginSession(sock, prefix) {
        const ip = normalizeHost(sock.remoteAddress || "?");
        console.log("Log: 【接入】TCP " + ip + ":" + sock.remotePort);
        try {
            sock.pause();
        } catch (_e) {
        }
        if (!this.limiter.allow(ip)) {
            console.log("Log: 【拒绝】" + ip + " PIN 失败次数过多，已锁定");
            sock.destroy();
            return;
        }
        this.peers = this.peers.filter((p) => p.isAlive());
        if (this.peers.length >= this.maxConnections) {
            console.log("Log: 【拒绝】" + ip + " 已达最大连接 " + this.maxConnections);
            sock.destroy();
            return;
        }
        const box = { peer: null };
        const peer = new TsPeer(sock, {
            asServer: true,
            material: this.material,
            server: this,
            onText: this.onText,
            onFileIo: this.onFileIo,
            onReady: () => {
                this.limiter.ok(ip);
            },
            onClosed: () => {
                const self = box.peer;
                if (self && self.authRejected && self.authRejected() && this.running) {
                    this.limiter.fail(ip);
                }
                this.peers = this.peers.filter((p) => p.isAlive());
            },
        });
        box.peer = peer;
        this.peers.push(peer);
        if (prefix && prefix.length) {
            sock.unshift(prefix);
        }
        peer.start();
        try {
            sock.resume();
        } catch (_e) {
        }
    }

    putLanGrant(host, psk, ttlMs, deviceName) {
        const h = normalizeHost(host);
        if (!h || !Buffer.isBuffer(psk)) {
            return;
        }
        this.lanGrants.set(h, {
            psk: Buffer.from(psk),
            expireAt: Date.now() + (Number(ttlMs) > 0 ? Number(ttlMs) : 60_000),
        });
        const name = String(deviceName || "").trim();
        if (name) {
            this.clientNames.set(h, name);
        }
    }

    revokeLanGrant(host) {
        this.lanGrants.delete(normalizeHost(host));
    }

    peekGrant(host) {
        this._purgeGrants();
        const g = this.lanGrants.get(normalizeHost(host));
        return g ? g.psk : null;
    }

    grantCandidates(host) {
        this._purgeGrants();
        const h = normalizeHost(host);
        const now = Date.now();
        const out = [];
        const exact = this.lanGrants.get(h);
        if (exact && exact.expireAt > now) {
            out.push({ host: h, psk: exact.psk, forHost: true });
        }
        for (const [key, g] of this.lanGrants) {
            if (key === h || !g || g.expireAt <= now) {
                continue;
            }
            out.push({ host: key, psk: g.psk, forHost: false });
        }
        return out;
    }

    consumeGrant(host, psk) {
        this.claimGrant(host, psk);
    }

    claimGrant(host, psk) {
        const h = normalizeHost(host);
        const g = this.lanGrants.get(h);
        if (!g || !psk || !g.psk.equals(psk) || g.expireAt <= Date.now()) {
            return false;
        }
        this.lanGrants.delete(h);
        return true;
    }

    _purgeGrants() {
        const now = Date.now();
        for (const [h, g] of this.lanGrants) {
            if (!g || g.expireAt <= now) {
                this.lanGrants.delete(h);
            }
        }
    }

    listAliveClients() {
        return this.peers.filter((p) => p.isAlive()).map((p) => {
            const sock = p.socket;
            const host = normalizeHost(sock && sock.remoteAddress);
            let name = this.clientNames.get(host) || "";
            // 扫码/PIN 本机连本机没有授权名时，用本机主机名回填
            if (!name && isSelfHost(host)) {
                name = localDeviceName();
            }
            return {
                host,
                port: sock && sock.remotePort || 0,
                name,
                label: name ? (name + "  ·  " + host) : host,
            };
        }).filter((c) => c.host);
    }

    kickHost(host) {
        const h = normalizeHost(host);
        if (!h) {
            return false;
        }
        let hit = false;
        for (const p of [...this.peers]) {
            const rh = normalizeHost(p.socket && p.socket.remoteAddress);
            if (rh === h) {
                p.close();
                hit = true;
            }
        }
        this.peers = this.peers.filter((p) => p.isAlive());
        this.clientNames.delete(h);
        this.revokeLanGrant(h);
        return hit;
    }

    readyCount() {
        return this.peers.filter((p) => p.isAlive()).length;
    }

    async sendToAll(text) {
        const snap = this.peers.filter((p) => p.isAlive());
        let sent = 0;
        for (const p of snap) {
            try {
                await p.sendText(text);
                sent++;
            } catch (e) {
                console.log("Log: sendToAll " + e);
            }
        }
        return sent;
    }

    /** 只换 PIN。新连接用新 PIN，已连接的 peer 仍拿旧对象。 */
    rotatePinIfDue() {
        if (!this.running || !this.material) {
            return false;
        }
        let prefs;
        try {
            prefs = require("../sendPrefs");
        } catch (e) {
            return false;
        }
        if (!prefs.isAppPinRotate()) {
            return false;
        }
        const period = Math.max(30, prefs.getAppPinRotateSec()) * 1000;
        if (Date.now() - this.materialAt < period) {
            return false;
        }
        this.material = Pairing.withRotatedPin(this.material);
        this.materialAt = Date.now();
        console.log("Log: PIN 周期更换 PIN=" + this.material.pin + "（PSK 不变）");
        return true;
    }

    pinRemainSec() {
        if (!this.running || !this.material) {
            return -1;
        }
        let prefs;
        try {
            prefs = require("../sendPrefs");
        } catch (e) {
            return -1;
        }
        if (!prefs.isAppPinRotate()) {
            return -1;
        }
        const period = Math.max(30, prefs.getAppPinRotateSec()) * 1000;
        const left = Math.ceil((this.materialAt + period - Date.now()) / 1000);
        return Math.max(0, left);
    }

    stop() {
        this.running = false;
        this.lanGrants.clear();
        this.clientNames.clear();
        for (const p of this.peers) {
            p.close();
        }
        this.peers = [];
        if (this.server) {
            try {
                this.server.close();
            } catch (e) {
                /* ignore */
            }
            this.server = null;
        }
    }
}

module.exports = { TsServer, ACK_TIMEOUT_MS: C.ACK_TIMEOUT_MS };
