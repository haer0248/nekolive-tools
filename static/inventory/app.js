(function () {
    'use strict';

    const { el, icon, toast, confirm, saveText, pickFile, celebrate, leave, flip, rollCount } = window.NekoUI;
    const $ = (id) => document.getElementById(id);

    const STORAGE_KEY = 'nekolive_inventory_calc_v1';
    const FIELDS = [['name', '商品名稱'], ['qty', '數量', '1'], ['cost', '單位成本', '0.01'], ['price', '單位售價', '0.01']];
    const CSV_HEADER = ['商品名稱', '庫存數量', '單位成本', '單位售價', '總成本', '總營收', '平台抽成金額', '淨收入', '淨利率(%)'];
    const MAX_FILE_BYTES = 5 * 1024 * 1024;
    const MAX_ITEMS = 2000;

    const body = $('items-body');
    const rate = $('commission-rate');
    const rowOf = new Map();
    const keys = new WeakMap();
    let lastKey = 0;
    let drag = null;

    const text = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).replace(/[\r\n]+/g, ' ').slice(0, 500) : '');
    const blankItem = () => ({ name: '', qty: '', cost: '', price: '' });
    const blankItems = () => [blankItem(), blankItem(), blankItem()];
    const normItem = (raw) => Object.fromEntries(FIELDS.map(([field]) => [field, text(raw[field])]));

    function num(value) {
        const parsed = parseFloat(value);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    const normRate = (value) => Math.min(100, Math.max(0, num(value)));

    function loadState() {
        let saved = null;
        try {
            saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        } catch (e) {
            saved = null;
        }
        const items = saved && Array.isArray(saved.items) ? saved.items.filter((item) => item && typeof item === 'object').map(normItem) : [];
        return { commissionRate: saved ? normRate(saved.commissionRate) : 0, items: items.length ? items : blankItems() };
    }

    const state = loadState();

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (e) {
            toast('儲存失敗，請先匯出 CSV 備份', 'error');
        }
    }

    function format(value) {
        return (Math.round(value * 100) / 100 || 0).toLocaleString('zh-TW', { maximumFractionDigits: 2 });
    }

    function compute(item) {
        const qty = num(item.qty);
        const cost = qty * num(item.cost);
        const revenue = qty * num(item.price);
        const commission = revenue * state.commissionRate / 100;
        return { qty, cost, revenue, commission, net: revenue - commission - cost };
    }

    const marginOf = ({ net, revenue }) => (revenue !== 0 ? net / revenue * 100 : 0);

    function keyOf(item) {
        if (!keys.has(item)) keys.set(item, ++lastKey);
        return keys.get(item);
    }

    // 清單可能很長，改抽成會動到每一格，still 是直接換掉數字。
    function paintNumber(node, value, unit, still) {
        const shown = format(value) + (unit || '');
        if (still) node.textContent = shown;
        else rollCount(node, shown);
        node.classList.toggle('is-error', value < 0);
    }

    function paintRow(row, item, still) {
        const result = compute(item);
        const cells = row.querySelectorAll('.calc-cell');
        [result.cost, result.revenue, result.commission, result.net].forEach((value, i) => paintNumber(cells[i], value, '', still));
        paintNumber(cells[4], marginOf(result), '%', still);
    }

    function paintSummary() {
        const sum = { qty: 0, cost: 0, revenue: 0, commission: 0, net: 0 };
        for (const item of state.items) {
            const result = compute(item);
            for (const key of Object.keys(sum)) sum[key] += result[key];
        }
        for (const key of Object.keys(sum)) paintNumber($('sum-' + key), sum[key]);
        paintNumber($('sum-margin'), marginOf(sum), '%');
    }

    const rows = () => [...body.querySelectorAll('[data-key]')];

    function moveItem(from, to) {
        if (from === to || to < 0 || to >= state.items.length) return;
        const [moved] = state.items.splice(from, 1);
        state.items.splice(to, 0, moved);
        saveState();
        flip(body, render);
        rows()[to].querySelector('.drag-handle').focus();
    }

    function rowIndexAt(y) {
        const all = rows();
        const index = all.findIndex((row) => y < row.getBoundingClientRect().bottom);
        return index < 0 ? all.length - 1 : index;
    }

    function endDrag(apply) {
        if (!drag) return;
        const { from, to } = drag;
        drag = null;
        for (const row of rows()) row.classList.remove('is-dragging', 'is-target');
        if (apply) moveItem(from, to);
    }

    function buildRow(item, index) {
        const handle = el('button', {
            class: 'drag-handle',
            type: 'button',
            title: '拖曳調整順序',
            'aria-label': `調整第 ${index + 1} 項的順序`,
            onpointerdown: (e) => {
                if (e.button !== 0) return;
                handle.setPointerCapture(e.pointerId);
                drag = { from: index, to: index };
                row.classList.add('is-dragging');
            },
            onpointermove: (e) => {
                if (!drag) return;
                drag.to = rowIndexAt(e.clientY);
                rows().forEach((other, i) => other.classList.toggle('is-target', i === drag.to && i !== drag.from));
            },
            onpointerup: () => endDrag(true),
            onpointercancel: () => endDrag(false),
            onkeydown: (e) => {
                if (e.key === 'Escape') endDrag(false);
                if (drag || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
                e.preventDefault();
                const from = state.items.indexOf(item);
                if (from >= 0) moveItem(from, from + (e.key === 'ArrowUp' ? -1 : 1));
            }
        }, icon('grip-vertical'));

        const inputs = FIELDS.map(([field, label, step]) => el('td', null, el('input', {
            type: step ? 'number' : 'text',
            min: step ? 0 : null,
            step,
            maxlength: step ? null : 500,
            value: item[field],
            placeholder: step ? '0' : label,
            'aria-label': `第 ${index + 1} 項的${label}`,
            oninput: (e) => {
                item[field] = e.target.value;
                saveState();
                paintRow(row, item);
                paintSummary();
            }
        })));

        const row = el('tr', { 'data-key': keyOf(item) },
            el('td', null, handle),
            inputs,
            Array.from({ length: 5 }, () => el('td', { class: 'text-right num calc-cell' })),
            el('td', null, el('button', {
                class: 'btn btn-ghost btn-icon btn-sm danger-text',
                type: 'button',
                title: '刪除',
                'aria-label': `刪除第 ${index + 1} 項`,
                onclick: () => leave(row, () => {
                    state.items = state.items.filter((other) => other !== item);
                    if (!state.items.length) state.items.push(blankItem());
                    saveState();
                    render();
                })
            }, icon('trash'))));
        paintRow(row, item);
        rowOf.set(item, row);
        return row;
    }

    function render() {
        drag = null;
        rowOf.clear();
        body.replaceChildren(...state.items.map(buildRow));
        paintSummary();
    }

    function csvText(value) {
        return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
    }

    function buildCsv() {
        const rows = state.items.map((item) => {
            const result = compute(item);
            return [csvText(item.name), num(item.qty), num(item.cost), num(item.price), ...[result.cost, result.revenue, result.commission, result.net, marginOf(result)].map((value) => value.toFixed(2))];
        });
        const cell = (value) => (/[",\r\n]/.test(String(value)) ? '"' + String(value).replace(/"/g, '""') + '"' : String(value));
        return '\ufeff' + [CSV_HEADER, ...rows].map((row) => row.map(cell).join(',')).join('\n');
    }

    function parseCsv(raw) {
        const source = raw.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
        const rows = [];
        let row = [];
        let cell = '';
        let quoted = false;
        for (let i = 0; i < source.length; i++) {
            const char = source[i];
            if (quoted) {
                if (char !== '"') cell += char;
                else if (source[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else quoted = false;
            } else if (char === '"') quoted = true;
            else if (char === ',') {
                row.push(cell);
                cell = '';
            } else if (char === '\n') {
                rows.push([...row, cell]);
                row = [];
                cell = '';
            } else cell += char;
        }
        if (cell || row.length) rows.push([...row, cell]);
        return rows;
    }

    function readItems(raw) {
        const rows = parseCsv(raw);
        if (rows.length && rows[0][0].trim() === '商品名稱') rows.shift();
        return rows
            .map(([name = '', qty = '', cost = '', price = '']) => normItem({ name: name.trim().replace(/^'(?=[=+\-@\t\r])/, ''), qty: qty.trim(), cost: cost.trim(), price: price.trim() }))
            .filter((item) => Object.values(item).some(Boolean));
    }

    async function exportCsv() {
        try {
            if (await saveText('inventory-calc.csv', buildCsv(), { label: 'CSV 檔案', extensions: ['csv'], type: 'text/csv' })) toast('已匯出');
        } catch (e) {
            toast('匯出失敗，請再試一次', 'error');
        }
    }

    async function importCsv() {
        const file = await pickFile('.csv,text/csv');
        if (!file) return;
        if (file.size > MAX_FILE_BYTES) {
            toast('檔案太大', 'error');
            return;
        }
        let items = [];
        try {
            items = readItems(await file.text());
        } catch (e) {
            toast('讀不到這個檔案', 'error');
            return;
        }
        if (!items.length) {
            toast('檔案裡沒有商品', 'error');
            return;
        }
        if (items.length > MAX_ITEMS) {
            toast(`一次最多匯入 ${MAX_ITEMS} 項`, 'error');
            return;
        }
        if (!await confirm({ title: `匯入 ${items.length} 項商品？`, message: '目前的清單會被換掉，無法復原。', confirmLabel: '匯入', danger: true })) return;
        state.items = items;
        saveState();
        render();
        celebrate($('import-csv'));
        toast(`已匯入 ${items.length} 項商品`);
    }

    $('add-row').addEventListener('click', () => {
        state.items.push(blankItem());
        saveState();
        render();
        body.lastElementChild.querySelector('input').focus();
    });

    $('clear-all').addEventListener('click', async () => {
        if (!await confirm({ title: '清空全部商品？', message: '清空後無法復原。', confirmLabel: '清空', danger: true })) return;
        state.items = blankItems();
        saveState();
        render();
    });

    rate.addEventListener('input', () => {
        state.commissionRate = normRate(rate.value);
        saveState();
        rowOf.forEach((row, item) => paintRow(row, item, true));
        paintSummary();
    });
    rate.addEventListener('change', () => {
        rate.value = state.commissionRate;
    });

    $('export-csv').addEventListener('click', exportCsv);
    $('import-csv').addEventListener('click', importCsv);

    rate.value = state.commissionRate;
    render();
})();
