(function (global) {
    'use strict';

    const PREFIX = 'nekolive:';
    const PAIR_KEY = PREFIX + 'pairCode';
    const MOVE_KEY = PREFIX + 'pairMove';
    const HISTORY_LIMIT = 20;
    const PAIR_RE = /^[a-zA-Z0-9]{4,40}$/;
    const STRONG_PAIR_LENGTH = 20;
    const FOREIGN_KEY = PREFIX + 'otherPairs';
    const FOREIGN_LIMIT = 5;
    const MAX_CONFIG_LENGTH = 200 * 1024;
    const inObs = !!global.obsstudio || navigator.userAgent.includes('OBS');

    const server = global.__NEKO_SYNC_SERVER__ || {};
    const apiBase = /^https?:\/\//.test(server.apiBase || '') ? server.apiBase.replace(/\/+$/, '') : '';

    function read(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }

    function write(key, value) {
        try {
            localStorage.setItem(key, value);
            return true;
        } catch (e) {
            return false;
        }
    }

    function remove(key) {
        try { localStorage.removeItem(key); } catch (e) { return; }
    }

    function parse(raw) {
        try {
            const value = JSON.parse(raw);
            return isObject(value) ? value : null;
        } catch (e) {
            return null;
        }
    }

    function isObject(value) {
        return !!value && typeof value === 'object' && !Array.isArray(value);
    }

    function merge(defaults, data) {
        const out = {};
        for (const source of [defaults, data]) {
            if (!isObject(source)) continue;
            for (const key of Object.keys(source)) {
                if (key !== '__proto__' && source[key] !== undefined && source[key] !== null) out[key] = source[key];
            }
        }
        return out;
    }

    function isPlainData(value, depth = 0) {
        if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
        if (typeof value === 'number') return Number.isFinite(value);
        if (typeof value !== 'object' || depth > 6) return false;
        return Object.keys(value).every((key) => !['__proto__', 'toString', 'valueOf', 'toJSON'].includes(key) && isPlainData(value[key], depth + 1));
    }

    function isWidgetData(value) {
        return isObject(value) && isPlainData(value) && JSON.stringify(value).length <= MAX_CONFIG_LENGTH;
    }

    // 別人的配對碼只留最近幾份，不然一直開不同的網址會把自己的儲存空間塞滿。
    function keepForeign(scope) {
        if (inObs) return;
        let list = [];
        try {
            list = JSON.parse(read(FOREIGN_KEY)) || [];
        } catch (e) {
            list = [];
        }
        if (!Array.isArray(list) || list[0] === scope) return;
        list = [scope, ...list.filter((s) => typeof s === 'string' && s !== scope && /^nekolive:[\w-]+:[a-zA-Z0-9]{4,40}:$/.test(s))];
        for (const old of list.splice(FOREIGN_LIMIT)) ['config', 'history', 'unsynced'].forEach((name) => remove(old + name));
        write(FOREIGN_KEY, JSON.stringify(list));
    }

    // 還沒傳到雲端的記號。每次儲存都不一樣，前一次的上傳成功時才不會把後一次的記號拿掉。
    function markUnsynced(key) {
        write(key, crypto.getRandomValues(new Uint32Array(2)).join('-'));
    }

    function clearUnsynced(key, mark) {
        if (read(key) === mark) remove(key);
    }

    function newPairCode() {
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
        let out = '';
        while (out.length < 24) {
            for (const byte of crypto.getRandomValues(new Uint8Array(32))) {
                if (byte < letters.length * 4 && out.length < 24) out += letters[byte % letters.length];
            }
        }
        return out;
    }

    function storedPairCode() {
        const code = read(PAIR_KEY);
        return code && PAIR_RE.test(code) ? code : null;
    }

    function ensurePairCode() {
        const stored = storedPairCode();
        if (stored) return stored;
        const code = newPairCode();
        write(PAIR_KEY, code);
        return code;
    }

    function urlPairCode() {
        const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
        const code = (hash.get('pair') || new URLSearchParams(location.search).get('pair') || '').trim();
        return PAIR_RE.test(code) ? code : null;
    }

    function request(method, path, body) {
        return fetch(apiBase + '/api/' + path, {
            method,
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
            headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
            body: body === undefined ? undefined : JSON.stringify(body)
        });
    }

    class NekoSync {
        constructor(widgetId, options = {}) {
            this.widgetId = widgetId;
            this.defaults = options.defaults || {};
            this.schemaVersion = options.schemaVersion || 1;
            this.role = options.role === 'output' ? 'output' : 'settings';
            this.pairCode = options.pairCode || null;
            this.status = 'local-only';
            this.handlers = { change: [], status: [], presence: [], command: [], pair: [] };
            this.revoked = false;
            this.sent = [];
            this.source = null;

            this.isOwn = !this.pairCode || this.pairCode === storedPairCode();
            const scope = PREFIX + widgetId + ':' + (this.isOwn ? '' : this.pairCode + ':');
            this.scope = scope;
            this.configKey = scope + 'config';
            this.historyKey = scope + 'history';
            this.unsyncedKey = scope + 'unsynced';

            global.addEventListener('storage', (e) => {
                if (this.isStale()) {
                    const wasOpen = !!this.source || this.status !== 'local-only';
                    this.disconnect();
                    this.setStatus('local-only');
                    if (wasOpen || e.key === PAIR_KEY || e.key === null) this.emit('pair');
                    return;
                }
                if (e.key !== this.configKey || e.newValue === null || e.newValue === e.oldValue) return;
                this.emit('change', this.load(), 'remote');
            });
        }

        // 配對碼在其他分頁換掉之後，這裡拿的還是舊的，不能再讀寫自己的設定。
        isStale() {
            return this.isOwn && !!this.pairCode && storedPairCode() !== this.pairCode;
        }

        store(text) {
            if (this.isStale()) return false;
            if (!this.isOwn) keepForeign(this.scope);
            return write(this.configKey, text);
        }

        on(name, handler) {
            this.handlers[name].push(handler);
            return this;
        }

        emit(name, ...args) {
            for (const handler of this.handlers[name]) handler(...args);
        }

        setStatus(status) {
            if (this.status === status) return;
            this.status = status;
            this.emit('status', status);
        }

        cloudEnabled() {
            return !!apiBase && !!this.pairCode;
        }

        path(kind) {
            return kind + '/' + this.pairCode + '/' + this.widgetId;
        }

        hasLocalData() {
            return read(this.configKey) !== null;
        }

        load() {
            return merge(this.defaults, parse(read(this.configKey)));
        }

        async pull() {
            if (!this.cloudEnabled()) return this.load();
            if (read(this.unsyncedKey) && this.hasLocalData()) {
                await this.push(this.load(), true);
                return this.load();
            }
            try {
                const res = await request('GET', this.path('config'));
                if (res.ok) {
                    const body = await res.json();
                    if (isObject(body.data)) this.store(JSON.stringify(body.data));
                }
            } catch (e) {
                return this.load();
            }
            return this.load();
        }

        async save(data, options = {}) {
            if (this.isStale()) return { ok: false, cloud: false, stale: true };
            const payload = merge(this.defaults, data);
            const text = JSON.stringify(payload);
            const stored = this.store(text);
            if (!options.skipHistory) this.pushLocalHistory(payload);
            if (!this.cloudEnabled()) return { ok: stored, cloud: false };

            markUnsynced(this.unsyncedKey);
            const ok = await this.push(payload, options.skipHistory);
            return { ok: ok || stored, cloud: ok, revoked: this.revoked };
        }

        async push(payload, skipHistory) {
            this.sent.push(JSON.stringify(payload));
            if (this.sent.length > 10) this.sent.shift();
            const mark = read(this.unsyncedKey);
            try {
                const res = await request('PUT', this.path('config'), { data: payload, version: this.schemaVersion, skipHistory: !!skipHistory });
                this.revoked = res.status === 410;
                // 429、410 之後還要再傳：410 是配對碼換掉了，改用新的之後才傳得上去。
                if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429 && res.status !== 410)) clearUnsynced(this.unsyncedKey, mark);
                return res.ok;
            } catch (e) {
                return false;
            }
        }

        pushLocalHistory(data) {
            const list = this.localHistory();
            if (list.length && JSON.stringify(list[0].data) === JSON.stringify(data)) return;
            write(this.historyKey, JSON.stringify([...list.reverse(), { data, savedAt: Date.now() }].slice(-HISTORY_LIMIT)));
        }

        localHistory() {
            try {
                const list = JSON.parse(read(this.historyKey));
                return Array.isArray(list) ? list.filter((h) => h && isObject(h.data)).reverse() : [];
            } catch (e) {
                return [];
            }
        }

        async history() {
            if (this.cloudEnabled()) {
                try {
                    const res = await request('GET', this.path('history'));
                    const list = res.ok ? await res.json() : null;
                    if (Array.isArray(list) && list.length) return list.filter((h) => h && isObject(h.data));
                } catch (e) {
                    return this.localHistory();
                }
            }
            return this.localHistory();
        }

        async remove() {
            for (const key of [this.configKey, this.historyKey, this.unsyncedKey]) remove(key);
            if (this.cloudEnabled()) await request('DELETE', this.path('config')).catch(() => null);
        }

        connect() {
            this.disconnect();
            if (!this.cloudEnabled() || this.isStale()) {
                this.setStatus('local-only');
                return;
            }
            this.setStatus('connecting');
            const source = new EventSource(apiBase + '/api/' + this.path('stream') + '?role=' + this.role);
            this.source = source;
            source.addEventListener('open', () => {
                this.setStatus('online');
                if (read(this.unsyncedKey) && this.hasLocalData()) this.push(this.load(), true);
            });
            source.addEventListener('update', (e) => this.receive(parse(e.data)));
            source.addEventListener('presence', (e) => this.emit('presence', parse(e.data) || {}));
            source.addEventListener('command', (e) => this.emit('command', parse(e.data) || {}));
            source.addEventListener('error', () => {
                this.setStatus('offline');
                if (source.readyState !== EventSource.CLOSED || this.source !== source) return;
                setTimeout(() => {
                    if (this.source === source) this.connect();
                }, 15000 + Math.random() * 15000);
            });
        }

        receive(message) {
            if (!message || !isObject(message.data) || this.isStale()) return;
            const text = JSON.stringify(message.data);
            const echo = this.sent.indexOf(text);
            if (echo !== -1) {
                this.sent.splice(0, echo + 1);
                return;
            }
            if (read(this.unsyncedKey)) return;
            if (text === read(this.configKey)) return;
            const stored = this.store(text);
            this.emit('change', stored ? this.load() : merge(this.defaults, message.data), 'remote');
        }

        async command(type) {
            if (!this.cloudEnabled()) return false;
            return request('POST', this.path('command'), { type }).then((r) => r.ok, () => false);
        }

        disconnect() {
            if (this.source) this.source.close();
            this.source = null;
        }
    }

    function localWidgets() {
        const out = {};
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const m = /^nekolive:([a-zA-Z0-9_-]+):config$/.exec(localStorage.key(i));
                const data = m && parse(read(localStorage.key(i)));
                if (data) out[m[1]] = { data, version: 1 };
            }
        } catch (e) {
            return out;
        }
        return out;
    }

    function pendingMove() {
        const move = parse(read(MOVE_KEY));
        return move && move.from === storedPairCode() && PAIR_RE.test(move.to) ? move.to : null;
    }

    async function pairWidgets(code) {
        const res = await request('GET', 'pair/' + code);
        if (res.ok) return (await res.json()).widgets;
        if (res.status === 404 || res.status === 410) return null;
        throw new Error('HTTP ' + res.status);
    }

    async function revokePair(code) {
        const res = await request('DELETE', 'pair/' + code + '?revoke=1');
        if (!res.ok && res.status !== 404) throw new Error('HTTP ' + res.status);
    }

    async function movePair(from, to) {
        const res = await request('POST', 'pair/' + from + '/move', { to });
        // 410：上次已經搬完，只是沒收到回應，或是在別的地方作廢了。
        if (res.ok || res.status === 410) return;
        const reason = (await res.json().catch(() => ({}))).error;
        if (res.status === 409) remove(MOVE_KEY);
        if (res.status !== 404) throw new Error('HTTP ' + res.status);
        if (reason !== 'pair_not_found') {
            // 還沒更新的同步伺服器沒有 move，一份一份搬。
            const widgets = await pairWidgets(from) || {};
            for (const id of Object.keys(widgets)) {
                const saved = await request('PUT', 'config/' + to + '/' + id, { data: widgets[id].data, version: widgets[id].version });
                if (!saved.ok) throw new Error('HTTP ' + saved.status);
            }
        }
        // 雲端還沒有資料的配對碼也要作廢，不然拿到的人可以搶先用它存設定。
        await revokePair(from);
    }

    // 改用搬好的配對碼，再把雲端沒有的設定傳上去。
    async function adoptPair(code) {
        const cloud = await pairWidgets(code) || {};
        // 等回應的時候，別的分頁可能已經換好了，或是使用者改用了別組。
        if (storedPairCode() === code) return code;
        if (pendingMove() !== code) throw new Error('changed');
        const waiting = Object.keys(localWidgets()).filter((id) => read(PREFIX + id + ':unsynced') || !Object.hasOwn(cloud, id));
        if (!store.setPairCode(code)) throw new Error('storage');
        // 還沒傳上去的先記著，這次失敗的話，下次開那個小工具會再傳。
        waiting.forEach((id) => markUnsynced(PREFIX + id + ':unsynced'));
        for (const id of waiting) {
            const data = parse(read(PREFIX + id + ':config'));
            if (storedPairCode() !== code) break;
            const mark = read(PREFIX + id + ':unsynced');
            if (!data || !mark) continue;
            const saved = await request('PUT', 'config/' + code + '/' + id, { data, version: 1 }).catch(() => null);
            if (!saved || !saved.ok) break;
            clearUnsynced(PREFIX + id + ':unsynced', mark);
        }
        return code;
    }

    const store = {
        newPairCode,
        storedPairCode,
        ensurePairCode,
        urlPairCode,
        cloudConfigured: () => !!apiBase,
        isPairCode: (code) => PAIR_RE.test(code),
        isWeakPairCode: (code) => !!code && code.length < STRONG_PAIR_LENGTH,
        async checkPairCode(code) {
            if (!PAIR_RE.test(code)) return '配對碼格式不正確';
            if (!apiBase) return '';
            try {
                const { status } = await request('GET', 'pair/' + code);
                if (status === 410) return '這組配對碼已經作廢，請到原本的裝置複製新的配對碼';
                if (status === 404 && code.length < STRONG_PAIR_LENGTH) return '查不到這組配對碼，請檢查有沒有打錯';
                return status === 200 || status === 404 ? '' : '現在無法確認配對碼，請稍後再試';
            } catch (e) {
                return '雲端連不上，請稍後再試';
            }
        },
        setPairCode(code) {
            if (!PAIR_RE.test(code) || !write(PAIR_KEY, code)) return false;
            const keys = [];
            for (let i = 0; i < localStorage.length; i++) {
                if (/^nekolive:.+:unsynced$/.test(localStorage.key(i))) keys.push(localStorage.key(i));
            }
            keys.forEach(remove);
            remove(MOVE_KEY);
            return true;
        },
        async exportAll() {
            const widgets = localWidgets();
            const pair = storedPairCode();
            if (apiBase && pair) Object.assign(widgets, await pairWidgets(pair));
            return widgets;
        },
        async importAll(widgets) {
            const pair = ensurePairCode();
            let count = 0;
            let notUploaded = 0;
            for (const id of Object.keys(widgets)) {
                if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,59}$/.test(id) || !isObject(widgets[id]) || !isWidgetData(widgets[id].data)) continue;
                const result = await new NekoSync(id, { pairCode: pair, schemaVersion: widgets[id].version }).save(widgets[id].data);
                if (result.ok) count++;
                if (result.ok && apiBase && !result.cloud) notUploaded++;
            }
            return { count, notUploaded };
        },
        async regeneratePair() {
            const old = storedPairCode();
            const code = pendingMove() || newPairCode();
            if (!apiBase || !old) {
                store.setPairCode(code);
                return code;
            }
            // 先記下新的配對碼：搬完之後沒收到回應或分頁被關掉，還找得回來。
            if (!write(MOVE_KEY, JSON.stringify({ from: old, to: code, at: Date.now() }))) throw new Error('storage');
            await movePair(old, code);
            return adoptPair(code);
        },
        // 上次換配對碼沒做完，雲端卻已經搬過去了，就接著用新的。沒有要接的回傳 null。
        async resumeMove() {
            const code = apiBase && pendingMove();
            if (!code) return null;
            try {
                const { ok, status } = await request('GET', 'pair/' + storedPairCode());
                if (ok) {
                    // 剛開始搬的可能還沒搬完，不能把新的配對碼忘掉。
                    if (Date.now() - parse(read(MOVE_KEY)).at > 10 * 60 * 1000) remove(MOVE_KEY);
                } else if ((status === 410 || status === 404) && await pairWidgets(code)) return await adoptPair(code);
            } catch (e) {
                return null;
            }
            return null;
        },
        async clearAll() {
            const pair = storedPairCode();
            if (apiBase && pair) await revokePair(pair);
            Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach(remove);
        }
    };

    global.NekoSync = NekoSync;
    global.NekoStore = store;
})(window);
