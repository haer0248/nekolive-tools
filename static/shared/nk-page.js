(function (global) {
    'use strict';

    const root = document.documentElement;
    const params = new URLSearchParams(location.search);
    const isPreview = params.get('preview') === '1';
    const isObs = root.classList.contains('is-obs');
    const outId = /^[1-9]\d{0,5}$/.test(params.get('out') || '') ? params.get('out') : '1';
    const REPO = 'https://github.com/haer0248/nekolive-tools';
    const THEMES = {
        auto: { next: 'light', icon: 'circle-half', label: '跟隨系統' },
        light: { next: 'dark', icon: 'sun', label: '淺色' },
        dark: { next: 'auto', icon: 'moon', label: '深色' }
    };

    function framedByOthers() {
        if (global.top === global) return false;
        try {
            return global.top.location.origin !== location.origin;
        } catch (e) {
            return true;
        }
    }

    function buildShell() {
        const { el, icon } = global.NekoUI;
        const host = document.querySelector('.nk');
        if (!host || document.querySelector('.site-nav')) return;

        const theme = el('button', { class: 'btn btn-ghost btn-icon btn-sm', type: 'button' });
        const paint = () => {
            const now = THEMES[global.NekoTheme.get()];
            theme.title = '外觀：' + now.label;
            theme.setAttribute('aria-label', theme.title);
            theme.replaceChildren(icon(now.icon));
        };
        theme.addEventListener('click', () => global.NekoTheme.set(THEMES[global.NekoTheme.get()].next));
        global.NekoTheme.onChange(paint);
        paint();

        const link = (href, name, label) => el('a', { class: 'btn btn-ghost btn-icon btn-sm', href, title: label, 'aria-label': label }, icon(name));
        host.prepend(el('header', { class: 'site-nav' },
            el('a', { class: 'site-nav-brand', href: '/' }, 'Nekolive', el('span', null, '線上小工具')),
            el('nav', { class: 'site-nav-actions', 'aria-label': '網站' }, link('/settings/', 'gear', '雲端儲存與備份'), link(REPO, 'github', 'GitHub'), theme)));
        host.append(el('footer', { class: 'site-footer' },
            'Made with 🩵 ', el('a', { href: 'https://haer0248.me/' }, '猫又おにぎり'), ' • Powered by ', el('a', { href: 'https://nekolive.net/' }, 'Nekolive.net')));
    }

    function readParams(options) {
        if (options.fromParams) return options.fromParams(params) || null;
        const out = {};
        for (const key of options.paramKeys || []) {
            if (params.has(key)) out[key] = params.get(key);
        }
        return Object.keys(out).length ? out : null;
    }

    function widgetIdOf(options, id) {
        return id === '1' ? options.widgetId : `${options.widgetId}--${id}`;
    }

    // 設定可能來自匯入的檔案或雲端，形狀跟預設值不同的欄位用預設值。
    function sameShape(value, fallback) {
        if (fallback === undefined || fallback === null) return true;
        if (Array.isArray(fallback)) return Array.isArray(value);
        if (typeof fallback === 'object') return typeof value === 'object' && !Array.isArray(value);
        return ['string', 'number', 'boolean'].includes(typeof value);
    }

    function mergeConfig(options, data) {
        const config = { ...options.defaults };
        for (const [key, value] of Object.entries(data && typeof data === 'object' ? data : {})) {
            if (value !== undefined && value !== null && sameShape(value, options.defaults[key])) config[key] = value;
        }
        if (!options.normalize) return config;
        try {
            return options.normalize(config);
        } catch (e) {
            return options.normalize({ ...options.defaults });
        }
    }

    function startOutput(options) {
        const meta = { preview: isPreview, obs: isObs && !isPreview, out: outId };
        // 畫不出來的設定不能讓畫面停住，之後修好的設定才進得來。
        const show = (data) => {
            try {
                options.render(mergeConfig(options, data), meta);
            } catch (e) {
                console.error(e);
                options.render(mergeConfig(options, null), meta);
            }
        };
        const legacy = readParams(options);
        const urlPair = global.NekoStore.urlPairCode();

        if (isPreview) {
            global.addEventListener('message', (e) => {
                if (e.source === global.parent && e.origin === location.origin && e.data && e.data.type === 'nk:preview') show(e.data.state);
            });
            if (global.parent !== global) global.parent.postMessage({ type: 'nk:preview-ready' }, location.origin);
            else show(legacy);
            return;
        }
        if (legacy && !urlPair) {
            show(legacy);
            return;
        }

        const sync = new global.NekoSync(widgetIdOf(options, outId), {
            defaults: options.defaults,
            schemaVersion: options.schemaVersion,
            role: 'output',
            pairCode: urlPair || global.NekoStore.storedPairCode()
        });
        show(sync.load());
        sync.on('change', show);
        sync.on('command', (command) => {
            if (command.type === 'reload') location.reload();
        });
        sync.on('pair', () => location.reload());
        sync.connect();
    }

    function startSettings(options) {
        const { el, icon, toast, confirm, copy, emptyState, saveText, pickFile, bump, celebrate, shake, slidePill } = global.NekoUI;
        const store = global.NekoStore;
        const main = document.querySelector('.nk main');
        const outputPage = options.outputPage || location.pathname;
        const legacy = readParams(options);
        const urlPair = store.urlPairCode();

        let pairCode = store.ensurePairCode();
        let outputs = { items: [{ id: '1', label: '輸出 1' }], nextId: 2 };
        let outputsSync = null;
        let outputsReady = null;
        let current = '1';
        let shownOutput = '1';
        let sync = null;
        let dirty = false;
        let remoteChanged = false;
        let outputCount = null;

        const form = new global.NkForm(options.defaults, () => {
            dirty = true;
            paintSaveBar();
            postPreview();
        });

        const switcher = el('div', { class: 'output-switcher' });
        const fields = el('div', { class: 'tool-main' });
        const statusBadge = el('span', { class: 'badge' });
        const reloadButton = el('button', { class: 'btn btn-icon', type: 'button', title: '重新整理 OBS 畫面', 'aria-label': '重新整理 OBS 畫面' }, icon('arrow-clockwise'));
        const urlField = el('input', { type: 'text', class: 'form-input is-code', readonly: true, 'aria-label': 'OBS 網址' });
        const weakPair = el('p', { class: 'message message-warning', hidden: true }, '這組配對碼比較短，容易被別人猜到，建議按「產生新的」。');
        const saveHint = el('span', { class: 'save-bar-hint', role: 'status' });
        const resetButton = el('button', { class: 'btn btn-ghost', type: 'button' });
        const saveButton = el('button', { class: 'btn btn-primary', type: 'button' }, '儲存並套用');
        const saveBar = el('div', { class: 'save-bar' }, saveHint, resetButton, saveButton);
        const size = options.preview || { width: 1920, height: 1080 };
        const stage = el('div', { class: 'stage', style: { aspectRatio: `${size.width} / ${size.height}` } });
        const frame = el('iframe', { title: '即時預覽', tabindex: '-1', src: outputPage + '?preview=1', style: { width: size.width + 'px', height: size.height + 'px' } });

        function obsUrl(masked) {
            const url = new URL(outputPage, location.origin);
            url.searchParams.set('obs', '1');
            if (current !== '1') url.searchParams.set('out', current);
            return url.href + '#pair=' + (masked ? '••••••••' : pairCode);
        }

        let previewTimer = 0;
        function postPreview(now) {
            clearTimeout(previewTimer);
            previewTimer = setTimeout(() => {
                if (frame.contentWindow) frame.contentWindow.postMessage({ type: 'nk:preview', state: form.values }, location.origin);
            }, now ? 0 : 120);
        }

        function paintSaveBar() {
            saveBar.classList.toggle('is-dirty', dirty || remoteChanged);
            saveHint.textContent = remoteChanged ? '其他裝置更新了設定，儲存會蓋過去' : dirty ? '有尚未儲存的修改' : '已儲存';
            resetButton.textContent = dirty ? '放棄修改' : '恢復預設';
        }

        function paintStatus() {
            const state = sync ? sync.status : 'local-only';
            let text = '只存在這台裝置';
            let tone = '';
            if (state === 'connecting') text = '連線中';
            else if (state === 'offline') [text, tone] = ['雲端離線', 'badge-warning'];
            else if (state === 'online' && outputCount === null) [text, tone] = ['雲端同步中', 'badge-success'];
            else if (state === 'online') [text, tone] = outputCount > 0 ? ['已加入 OBS', 'badge-success'] : ['尚未加入 OBS', ''];
            statusBadge.className = 'badge ' + tone;
            const changed = statusBadge.textContent && statusBadge.textContent !== text;
            statusBadge.replaceChildren(el('span', { class: 'dot' }), text);
            if (changed) bump(statusBadge);
            reloadButton.disabled = !(state === 'online' && outputCount > 0);
        }

        function paintSwitcher() {
            const selected = outputs.items.find((o) => o.id === current) || outputs.items[0];
            const small = (name, label, onclick, extra) => el('button', { class: 'btn btn-ghost btn-icon btn-sm ' + (extra || ''), type: 'button', title: label, 'aria-label': label, onclick }, icon(name));
            const active = () => switcher.querySelector('[aria-pressed="true"]');
            const old = active();
            const before = old && old.getBoundingClientRect();
            const was = shownOutput;
            shownOutput = current;
            switcher.replaceChildren(
                el('div', { class: 'page-tabs', role: 'group', 'aria-label': '輸出' }, outputs.items.map((o) =>
                    el('button', { class: 'page-tab', type: 'button', 'aria-pressed': String(o.id === current), onclick: () => select(o.id) }, o.label))),
                small('plus-lg', '新增輸出', addOutput),
                small('pencil', '修改名稱', () => renameOutput(selected)),
                current === '1' ? '' : small('trash', '刪除輸出', () => removeOutput(selected), 'danger-text'));
            const now = active();
            if (before && now && was !== current) slidePill(now.parentElement, before, now);
        }

        function apply(config) {
            form.fill(mergeConfig(options, config));
            dirty = false;
            remoteChanged = false;
            paintSaveBar();
            postPreview();
        }

        async function leaveCurrent() {
            return !dirty || confirm({ title: '還沒儲存', message: '切換輸出後，還沒儲存的修改會不見。', confirmLabel: '放棄修改並切換', danger: true });
        }

        function open(id) {
            if (sync) sync.disconnect();
            current = id;
            outputCount = null;
            const mine = new global.NekoSync(widgetIdOf(options, id), { defaults: options.defaults, schemaVersion: options.schemaVersion, pairCode });
            sync = mine;
            mine.on('status', () => {
                if (sync !== mine) return;
                if (mine.status !== 'online') outputCount = null;
                paintStatus();
            });
            mine.on('presence', (p) => {
                if (sync !== mine) return;
                outputCount = Number(p.outputs) || 0;
                paintStatus();
            });
            mine.on('change', (config) => {
                if (sync !== mine) return;
                if (dirty) {
                    remoteChanged = true;
                    paintSaveBar();
                } else apply(config);
            });
            mine.on('pair', () => {
                if (sync === mine) followPair();
            });
            apply(mine.load());
            urlField.value = obsUrl(true);
            paintSwitcher();
            paintStatus();
            mine.connect();
        }

        async function select(id) {
            if (id !== current && await leaveCurrent()) open(id);
        }

        async function saveOutputs(next) {
            outputs = next;
            const result = await outputsSync.save(outputs, { skipHistory: true });
            if (!result.ok) toast('輸出清單儲存失敗', 'error');
        }

        async function addOutput() {
            // 清單還沒讀到就存，會蓋掉雲端的。
            await outputsReady;
            if (outputs.items.length >= 50) {
                toast('最多 50 個輸出', 'warning');
                return;
            }
            if (!await leaveCurrent()) return;
            const id = String(outputs.nextId);
            await saveOutputs({ items: [...outputs.items, { id, label: `輸出 ${id}` }], nextId: outputs.nextId + 1 });
            open(id);
        }

        async function renameOutput({ id }) {
            await outputsReady;
            const output = outputs.items.find((o) => o.id === id);
            if (!output) return;
            const input = el('input', { type: 'text', class: 'form-input', maxlength: 40, value: output.label, 'aria-label': '輸出名稱', style: { marginTop: '16px' } });
            if (!await confirm({ title: '修改名稱', body: input, confirmLabel: '儲存', invalid: () => (input.value.trim() ? null : input) })) return;
            await saveOutputs({ ...outputs, items: outputs.items.map((o) => (o.id === output.id ? { ...o, label: input.value.trim() } : o)) });
            paintSwitcher();
        }

        async function removeOutput(output) {
            const removed = sync;
            const ok = await confirm({ title: `刪除「${output.label}」？`, message: '這個輸出的設定會一起刪除，OBS 裡的網址也會失效。', confirmLabel: '刪除', danger: true });
            if (!ok) return;
            await outputsReady;
            // 對話框開著時，別的分頁換了配對碼：現在打開的已經是另一組設定。
            if (sync !== removed) {
                toast('配對碼已經換過了，沒有刪除', 'error');
                return;
            }
            await saveOutputs({ ...outputs, items: outputs.items.filter((o) => o.id !== output.id) });
            open('1');
            await removed.remove();
            toast('已刪除輸出');
        }

        const loadOutputs = () => (outputsReady = pullOutputs());

        async function pullOutputs() {
            outputsSync = new global.NekoSync(options.widgetId + '--outputs', { pairCode });
            const data = await outputsSync.pull();
            const items = (Array.isArray(data.items) ? data.items : [])
                .filter((o) => o && /^[1-9]\d{0,5}$/.test(o.id) && typeof o.label === 'string')
                .map((o) => ({ id: o.id, label: o.label.slice(0, 40) }));
            if (!items.some((o) => o.id === '1')) items.unshift({ id: '1', label: '輸出 1' });
            const maxId = Math.max(...items.map((o) => Number(o.id)));
            outputs = { items, nextId: Math.max(maxId + 1, Number(data.nextId) || 0) };
            paintSwitcher();
        }

        let saveAgain = false;

        async function save(config, doneMessage, button) {
            saveAgain = false;
            saveButton.disabled = true;
            const next = mergeConfig(options, config);
            const target = sync;
            const before = JSON.stringify(form.values);
            const result = await target.save(next);
            saveButton.disabled = false;
            if (result.stale) {
                if (sync === target) await followPair();
                return;
            }
            if (!result.ok) {
                toast('儲存失敗，瀏覽器不讓網站存資料，雲端也連不上', 'error');
                shake(button || saveButton);
                return;
            }
            // 儲存到一半又改了東西、按了 Ctrl+S，把後來改的也存起來。
            // 還原、匯入時表單還是舊的，沒有改過就不能再存，不然會蓋回去。
            if (saveAgain && sync === target && JSON.stringify(form.values) !== before) {
                save(form.values, doneMessage);
                return;
            }
            // 儲存的時候切換了輸出，或又改了設定：畫面上的內容要留著。
            if (sync === target && JSON.stringify(form.values) === before) {
                apply(next);
                if (location.search) history.replaceState(null, '', location.pathname);
            }
            if (result.revoked) toast('已存在這台裝置，但這組配對碼已經作廢，請套用新的配對碼', 'warning');
            else if (target.cloudEnabled() && !result.cloud) toast('已存在這台裝置，但雲端連不上，OBS 畫面要等連上後才會更新', 'warning');
            else {
                celebrate(button || saveButton);
                toast(doneMessage);
            }
        }

        async function showHistory() {
            const list = await sync.history();
            const body = list.length ? el('ul', { class: 'history-list' }) : emptyState('目前還沒有歷史版本', '儲存設定後就會出現在這裡！');
            let picked = null;
            list.forEach((entry, i) => {
                const when = new Date(entry.savedAt).toLocaleString('zh-TW', { hour12: false });
                const action = i === 0 ? el('span', { class: 'badge badge-accent' }, '最新') : el('button', {
                    class: 'btn btn-sm',
                    type: 'button',
                    onclick: (e) => {
                        picked = entry;
                        e.target.closest('dialog').close();
                    }
                }, '還原');
                body.append(el('li', null, el('span', { class: 'num' }, when), action));
            });
            await confirm({ title: '歷史版本', message: '每次儲存都會留下一份，最多 20 份。還原後，現在的設定也會留在清單裡。', body, confirmLabel: '關閉', cancelLabel: null });
            if (picked) await save(picked.data, '已還原');
        }

        async function exportSettings() {
            const payload = { widget: options.widgetId, version: options.schemaVersion || 1, exportedAt: new Date().toISOString(), data: form.values };
            await saveText(`${options.widgetId}-settings-${Date.now()}.json`, JSON.stringify(payload, null, 2));
        }

        async function importSettings(e) {
            const button = e.currentTarget;
            const file = await pickFile();
            if (!file) return;
            let parsed = null;
            try {
                parsed = file.size < 1024 * 1024 ? JSON.parse(await file.text()) : null;
            } catch (e) {
                parsed = null;
            }
            if (!parsed || parsed.widget !== options.widgetId || !parsed.data || typeof parsed.data !== 'object') {
                toast('這不是這個小工具的設定檔', 'error');
                return;
            }
            const ok = await confirm({ title: '匯入設定？', message: '目前這個輸出的設定會被換掉，之後可以從歷史版本還原。', confirmLabel: '匯入' });
            if (ok) await save({ ...parsed.data, ...options.onImport }, '已匯入設定', button);
        }

        // 同一份設定換了配對碼時要留著還沒儲存的修改（keepEdits），回傳有沒有這種修改。
        async function switchPair(code, keepEdits) {
            pairCode = code;
            paintWeakPair();
            await loadOutputs();
            const unsaved = keepEdits && dirty ? { ...form.values } : null;
            open(outputs.items.some((o) => o.id === current) ? current : '1');
            if (unsaved) form.patch(unsaved);
            return !!unsaved;
        }

        async function usePair(code, doneMessage) {
            const problem = await store.checkPairCode(code);
            if (problem || !store.setPairCode(code)) {
                toast(problem || '儲存失敗，瀏覽器不讓網站存資料', 'error');
                return;
            }
            await switchPair(code);
            toast(doneMessage);
        }

        let following = false;
        async function followPair() {
            if (following) return;
            following = true;
            const unsaved = await switchPair(store.ensurePairCode(), true);
            following = false;
            toast(unsaved ? '配對碼已在其他分頁更換，修改還沒儲存，請再按一次儲存' : '配對碼已在其他分頁更換', 'warning');
        }

        function paintWeakPair() {
            weakPair.hidden = !store.isWeakPairCode(pairCode);
        }

        async function changePair() {
            const input = el('input', { type: 'password', class: 'form-input is-code', autocomplete: 'off', maxlength: 40, 'aria-label': '配對碼', style: { marginTop: '16px' } });
            const ok = await confirm({ title: '使用其他配對碼', message: '貼上另一台裝置的配對碼，兩邊就會用同一份設定。這台裝置的畫面會換成那組配對碼的內容。', body: input, confirmLabel: '套用', invalid: () => (input.value.trim() ? null : input) });
            const code = input.value.trim();
            if (!ok || code === pairCode) return;
            await usePair(code, '已套用配對碼');
        }

        async function regeneratePair() {
            const ok = await confirm({
                title: '產生新的配對碼？',
                message: '配對碼外流時使用。所有小工具的設定會搬到新的配對碼，舊的配對碼和雲端資料會刪除，OBS 裡每個網址都要重新複製。',
                confirmLabel: '產生新的配對碼',
                danger: true
            });
            if (!ok) return;
            try {
                await store.regeneratePair();
            } catch (e) {
                toast('雲端連不上，請稍後再試', 'error');
                return;
            }
            await switchPair(store.storedPairCode(), true);
            toast('已產生新的配對碼，記得更新 OBS 裡的網址');
        }

        function paramsUrl() {
            const url = new URL(outputPage, location.origin);
            const values = options.toParams ? options.toParams(form.values) : Object.fromEntries((options.paramKeys || []).map((k) => [k, form.values[k]]));
            for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
            url.searchParams.set('obs', '1');
            return url.href;
        }

        const button = (name, label, onclick) => el('button', { class: 'btn btn-sm', type: 'button', onclick }, name ? icon(name) : null, label);
        const side = el('aside', { class: 'tool-side' },
            el('section', null, el('h2', { class: 'side-title' }, '即時預覽'), stage),
            el('section', null,
                el('div', { class: 'side-head' }, el('h2', { class: 'side-title' }, 'OBS 瀏覽器來源'), statusBadge),
                el('div', { class: 'input-row' }, urlField,
                    el('button', { class: 'btn btn-primary btn-icon', type: 'button', title: '複製網址', 'aria-label': '複製網址', onclick: () => copy(obsUrl(false)) }, icon('copy')),
                    reloadButton),
                el('p', { class: 'form-help' }, '網址裡有配對碼，拿到的人就能改你的畫面，不要公開或在直播上顯示。'),
                options.paramKeys || options.toParams ? button('link-45deg', '複製不連雲端的網址', () => copy(paramsUrl())) : null),
            el('section', null, el('h2', { class: 'side-title' }, '備份與匯入'),
                el('div', { class: 'btn-row' }, button('clock-history', '歷史版本', showHistory), button('download', '匯出', exportSettings), button('upload', '匯入', importSettings))),
            store.cloudConfigured() ? el('section', null, el('h2', { class: 'side-title' }, '配對碼'),
                el('div', { class: 'btn-row' }, button('copy', '複製', () => copy(pairCode)), button('box-arrow-in-right', '使用其他配對碼', changePair), button('arrow-repeat', '產生新的', regeneratePair)),
                el('p', { class: 'form-help' }, '在另一台裝置貼上同一組配對碼，就能編輯同一份設定。'), weakPair) : null);
        paintWeakPair();

        stage.append(frame);
        new ResizeObserver(([entry]) => {
            frame.style.transform = `scale(${entry.contentRect.width / size.width})`;
        }).observe(stage);
        global.addEventListener('message', (e) => {
            if (e.source === frame.contentWindow && e.origin === location.origin && e.data && e.data.type === 'nk:preview-ready') postPreview(true);
        });

        reloadButton.addEventListener('click', async () => {
            if (await sync.command('reload')) toast('已重新整理 OBS 畫面', 'info');
            else toast('雲端連不上，請直接在 OBS 裡重新整理', 'error');
        });
        saveButton.addEventListener('click', () => save(form.values, '已儲存並套用'));
        resetButton.addEventListener('click', async () => {
            if (dirty) {
                apply(sync.load());
                return;
            }
            const ok = await confirm({ title: '恢復預設設定？', message: '目前的設定會被換掉，之後可以從歷史版本還原。', confirmLabel: '恢復預設', danger: true });
            if (ok) await save(options.defaults, '已恢復預設設定');
        });
        global.addEventListener('keydown', (e) => {
            if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return;
            e.preventDefault();
            if (e.repeat || document.querySelector('dialog[open]')) return;
            // 數字欄位離開時才寫回，先離開再回來，才能接著打字。
            const focused = document.activeElement;
            if (focused) focused.blur();
            if (saveButton.disabled) saveAgain = true;
            else saveButton.click();
            if (focused && focused !== document.body) focused.focus({ preventScroll: true });
        });
        global.addEventListener('beforeunload', (e) => {
            if (dirty) e.preventDefault();
        });

        fields.append(...[options.form(form)].flat(), saveBar);
        main.append(options.outputs === false ? '' : switcher, el('div', { class: 'tool-layout' }, fields, side));

        open('1');
        loadOutputs();
        store.resumeMove().then(async (code) => {
            if (!code) return;
            await switchPair(code, true);
            toast('上次換的配對碼已經生效，記得更新 OBS 裡的網址', 'warning');
        });

        if (legacy) {
            form.patch(mergeConfig(options, { ...legacy, ...options.onImport }));
            toast('已帶入網址裡的設定，按儲存就會套用', 'info');
        }
        if (urlPair && urlPair !== pairCode) {
            history.replaceState(null, '', location.pathname);
            confirm({ title: '改用網址裡的配對碼？', message: '這個網址帶著另一組配對碼。套用後，這台裝置會改成編輯那組配對碼的設定。不是你自己的網址請按取消。', confirmLabel: '套用' })
                .then((ok) => ok && usePair(urlPair, '已套用配對碼'));
        } else if (urlPair) history.replaceState(null, '', location.pathname);
    }

    global.NkTool = {
        isPreview,
        isObs,
        framedByOthers,
        start(options) {
            if (isPreview && framedByOthers()) return;
            if (isObs || options.outputOnly) startOutput(options);
            else if (!framedByOthers()) startSettings(options);
        },
        fontFamily(font, fallback) {
            const tail = fallback || "'Noto Sans TC', sans-serif";
            let value = String(font || '').replace(/[;{}<>\\]/g, '').trim();
            if (!value) return tail;
            if (!/[,"']/.test(value) && !/^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-(sans-serif|serif|monospace|rounded))$/i.test(value)) value = '"' + value + '"';
            return value + ', ' + tail;
        },
        fontSize(raw, fallback) {
            const size = global.NkForm ? global.NkForm.parseSize(raw, fallback) : null;
            return size ? size.value + size.unit : fallback;
        },
        // 只收單純的顏色。var()、註解、引號這些能通過 CSS.supports，卻可以夾帶 url()。
        color(raw, fallback) {
            const value = ['string', 'number'].includes(typeof raw) ? String(raw).trim().replace(/^%23/, '#') : '';
            if (/^[0-9a-f]{6}$/i.test(value)) return '#' + value;
            const plain = value.length <= 80 && /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\w\s.,%/+-]*\)|(hwb|lab|lch|oklab|oklch|color)\([\w\s.,%/+-]*\))$/i.test(value);
            return plain && global.CSS.supports('color', value) ? value : fallback;
        },
        number(raw, fallback, min = -Infinity, max = Infinity) {
            const value = parseFloat(raw);
            return Math.min(max, Math.max(min, Number.isFinite(value) ? value : fallback));
        }
    };

    if (!isObs) {
        if (framedByOthers()) document.querySelector('.nk').replaceChildren(Object.assign(document.createElement('a'), { href: location.href, target: '_blank', rel: 'noopener', textContent: '在新分頁開啟' }));
        else buildShell();
    }
})(window);
