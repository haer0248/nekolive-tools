(function () {
    'use strict';

    const { el, icon, toast, confirm, copy, saveText, pickFile, celebrate, confetti, shake } = window.NekoUI;
    const store = window.NekoStore;
    const main = document.querySelector('.nk main');
    let busy = false;

    async function run(label, task, button) {
        if (busy) return;
        busy = true;
        try {
            await task();
        } catch (e) {
            toast(`${label}失敗，請稍後再試`, 'error');
            shake(button);
        }
        busy = false;
    }

    const button = (name, label, onclick, extra = '') => el('button', { type: 'button', class: 'btn ' + extra, onclick }, name ? icon(name) : null, label);
    const row = (title, hint, ...controls) => el('section', { class: 'setting-row' },
        el('div', null, el('h2', null, title), el('p', { class: 'form-help' }, hint)),
        el('div', { class: 'setting-row-control' }, controls));

    async function changePair(e) {
        const button = e.currentTarget;
        const input = el('input', { type: 'password', class: 'form-input is-code', autocomplete: 'off', maxlength: 40, 'aria-label': '配對碼', style: { marginTop: '16px' } });
        const ok = await confirm({ title: '使用其他配對碼', message: '貼上另一台裝置的配對碼，兩邊就會用同一份設定。這台裝置會換成那組配對碼的內容。', body: input, confirmLabel: '套用', invalid: () => (input.value.trim() ? null : input) });
        const code = input.value.trim();
        if (!ok) return;
        const problem = await store.checkPairCode(code);
        if (problem || !store.setPairCode(code)) toast(problem || '儲存失敗，瀏覽器不讓網站存資料', 'error');
        else {
            celebrate(button);
            toast('已套用配對碼');
            paintWeakPair();
        }
    }

    async function regeneratePair(e) {
        const button = e.currentTarget;
        const ok = await confirm({
            title: '產生新的配對碼？',
            message: '配對碼外流時使用。所有小工具的設定會搬到新的配對碼，舊的配對碼和雲端資料會刪除，OBS 裡每個網址都要重新複製。',
            confirmLabel: '產生新的配對碼',
            danger: true
        });
        if (!ok) return;
        await run('產生配對碼', async () => {
            await store.regeneratePair();
            celebrate(button);
            toast('已產生新的配對碼，記得更新 OBS 裡的網址');
            paintWeakPair();
        }, button);
    }

    async function exportAll() {
        await run('匯出', async () => {
            const widgets = await store.exportAll();
            if (!Object.keys(widgets).length) {
                toast('目前還沒有儲存過的設定', 'warning');
                return;
            }
            await saveText(`nekolive-tools-${Date.now()}.json`, JSON.stringify({ type: 'nekolive-tools-backup', version: 1, exportedAt: new Date().toISOString(), widgets }, null, 2));
        });
    }

    async function importAll(e) {
        const button = e.currentTarget;
        const file = await pickFile();
        if (!file) return;
        let parsed = null;
        try {
            parsed = file.size < 10 * 1024 * 1024 ? JSON.parse(await file.text()) : null;
        } catch (e) {
            parsed = null;
        }
        if (!parsed || parsed.type !== 'nekolive-tools-backup' || !parsed.widgets || typeof parsed.widgets !== 'object') {
            toast('這不是小工具的備份檔', 'error');
            return;
        }
        const ok = await confirm({ title: '匯入所有設定？', message: '備份檔裡有的小工具，設定會換成備份檔的內容。其他小工具不會變。只匯入你自己匯出的檔案，不要用別人給的。', confirmLabel: '匯入' });
        if (!ok) return;
        await run('匯入', async () => {
            // 備份檔可能是別人給的，自訂 HTML 先不載入網路圖片。
            let blocked = false;
            for (const [id, widget] of Object.entries(parsed.widgets)) {
                const data = /^custom-text(--\d+)?$/.test(id) && widget && widget.data;
                if (!data || typeof data !== 'object') continue;
                blocked = blocked || (data.mode === 'html' && data.webImages !== false);
                data.webImages = false;
            }
            const { count, notUploaded } = await store.importAll(parsed.widgets);
            const skipped = Object.keys(parsed.widgets).length - count;
            if (count) confetti(button);
            toast(skipped ? `已匯入 ${count} 份設定，${skipped} 份內容不正確，沒有匯入` : `已匯入 ${count} 份設定`, skipped ? 'warning' : undefined);
            if (notUploaded) toast(`有 ${notUploaded} 份只存在這台裝置，沒有傳到雲端。請確認配對碼還有效，再匯入一次`, 'warning');
            if (blocked) toast('自訂 HTML 的網路圖片先關掉了，要顯示的話到自訂文字裡打開', 'warning');
        });
    }

    async function clearAll() {
        const ok = await confirm({
            title: '清空所有資料？',
            message: '這台裝置和雲端上，這組配對碼的所有設定都會刪除，救不回來。OBS 裡的畫面也會失效。請輸入「清空」確認。',
            confirmLabel: '清空',
            danger: true,
            requireText: '清空'
        });
        if (!ok) return;
        await run('清空', async () => {
            await store.clearAll();
            toast('已清空所有資料');
        });
    }

    const weakPair = el('p', { class: 'message message-warning', hidden: true }, '你的配對碼比較短，容易被別人猜到，建議產生新的配對碼。');
    function paintWeakPair() {
        weakPair.hidden = !store.cloudConfigured() || !store.isWeakPairCode(store.storedPairCode());
    }
    paintWeakPair();
    window.addEventListener('storage', paintWeakPair);

    main.append(
        weakPair,
        store.cloudConfigured() ? el('div', { class: 'card' },
            row('配對碼', '等同密碼，拿到的人就能看到和修改你的設定。', button('copy', '複製', () => copy(store.ensurePairCode())), button('box-arrow-in-right', '使用其他配對碼', changePair)),
            row('產生新的配對碼', '配對碼外流時使用，設定會一起搬過去。', button('arrow-repeat', '產生新的', regeneratePair))) : '',
        el('div', { class: 'card' },
            row('備份', '所有小工具的設定，存成一個 JSON 檔案。', button('download', '匯出', exportAll), button('upload', '匯入', importAll)),
            row('清空資料', '刪除這台裝置和雲端上的所有設定。', button(null, '清空所有資料', clearAll, 'btn-danger')))
    );

    store.resumeMove().then((code) => {
        if (!code) return;
        toast('上次換的配對碼已經生效，記得更新 OBS 裡的網址', 'warning');
        paintWeakPair();
    });
})();
