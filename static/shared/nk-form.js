(function (global) {
    'use strict';

    const { el, icon, toast, leave, shake } = global.NekoUI;
    let seq = 0;
    const HEX = /^#[0-9a-f]{6}$/i;

    function clamp(value, min, max) {
        if (min !== undefined && value < min) return min;
        if (max !== undefined && value > max) return max;
        return value;
    }

    function parseSize(raw, fallback) {
        const m = /^([\d.]+)\s*(px|%|rem|em|vw|vh)?$/i.exec(String(raw === undefined ? '' : raw).trim());
        const value = m ? parseFloat(m[1]) : NaN;
        if (!(value > 0)) return fallback === undefined ? null : parseSize(fallback);
        return { value, unit: (m[2] || 'px').toLowerCase() };
    }

    class NkForm {
        constructor(defaults, onEdit) {
            this.defaults = defaults;
            this.values = { ...defaults };
            this.onEdit = onEdit;
            this.fills = [];
        }

        fill(values) {
            this.values = { ...this.defaults, ...values };
            this.refresh();
        }

        refresh() {
            for (const fill of this.fills) fill(this.values);
        }

        set(key, value) {
            const next = typeof this.defaults[key] === 'string' && typeof value === 'number' ? String(value) : value;
            if (this.values[key] === next) return;
            this.values = { ...this.values, [key]: next };
            this.refresh();
            this.onEdit(this.values);
        }

        patch(values) {
            this.values = { ...this.values, ...values };
            this.refresh();
            this.onEdit(this.values);
        }

        bind(fill) {
            this.fills.push(fill);
        }

        field(label, control, options = {}) {
            const id = options.id || null;
            const group = el('div', { class: 'form-group' },
                label ? el(id ? 'label' : 'span', { class: 'form-label', for: id }, label) : null,
                control,
                options.hint ? el('p', { class: 'form-help' }, options.hint) : null);
            if (options.when) this.bind((values) => { group.hidden = !options.when(values); });
            return group;
        }

        section(title, ...children) {
            return el('section', { class: 'card' }, title ? el('h2', { class: 'card-title' }, title) : null, children);
        }

        sectionWhen(when, title, ...children) {
            const node = this.section(title, ...children);
            this.bind((values) => { node.hidden = !when(values); });
            return node;
        }

        grid(...children) {
            return el('div', { class: 'form-grid' }, children);
        }

        note(text) {
            return el('p', { class: 'form-help' }, text);
        }

        input(key, props, read, show) {
            const node = el('input', props);
            this.bind((values) => {
                if (document.activeElement !== node || read(node) !== values[key]) {
                    const text = show ? show(values[key]) : String(values[key] === undefined ? '' : values[key]);
                    if (node.value !== text) node.value = text;
                }
            });
            node.addEventListener('input', () => {
                const value = read(node);
                if (value !== undefined) this.set(key, value);
            });
            return node;
        }

        text(key, label, options = {}) {
            const id = 'f' + (++seq);
            const node = this.input(key, { type: 'text', class: 'form-input', id, placeholder: options.placeholder, maxlength: options.maxlength || 500 }, (n) => n.value);
            return this.field(label, node, { ...options, id });
        }

        textarea(key, label, options = {}) {
            const id = 'f' + (++seq);
            const node = el('textarea', { class: 'form-textarea', id, rows: options.rows || 4, placeholder: options.placeholder, maxlength: options.maxlength || 20000 });
            this.bind((values) => { if (node.value !== values[key]) node.value = values[key] || ''; });
            node.addEventListener('input', () => this.set(key, node.value));
            return this.field(label, node, { ...options, id });
        }

        datetime(key, label, options = {}) {
            const id = 'f' + (++seq);
            const node = this.input(key, { type: options.type || 'datetime-local', class: 'form-input', id, step: options.step }, (n) => n.value);
            return this.field(label, node, { ...options, id });
        }

        number(key, label, options = {}) {
            const id = 'f' + (++seq);
            const { min, max, step } = options;
            const node = el('input', { type: 'number', class: 'form-input', id, min, max, step: step || 1 });
            this.bind((values) => { if (document.activeElement !== node) node.value = values[key]; });
            node.addEventListener('input', () => {
                if (Number.isFinite(node.valueAsNumber) && node.valueAsNumber === clamp(node.valueAsNumber, min, max)) this.set(key, node.valueAsNumber);
            });
            node.addEventListener('change', () => {
                const value = Number.isFinite(node.valueAsNumber) ? node.valueAsNumber : parseFloat(this.values[key]);
                const next = clamp(Number.isFinite(value) ? value : parseFloat(this.defaults[key]), min, max);
                if (next !== node.valueAsNumber) shake(node);
                node.value = next;
                this.set(key, next);
            });
            return this.field(options.unit ? `${label}（${options.unit}）` : label, node, { ...options, id });
        }

        range(key, label, options = {}) {
            const id = 'f' + (++seq);
            const node = el('input', { type: 'range', id, min: options.min, max: options.max, step: options.step || 1 });
            const output = el('output', { for: id });
            this.bind((values) => {
                node.value = values[key];
                output.textContent = values[key] + (options.unit || '');
            });
            node.addEventListener('input', () => this.set(key, node.valueAsNumber));
            const body = el('div', null, el('div', { class: 'range-head' }, el('label', { for: id }, label), output), node);
            return this.field(null, body, options);
        }

        color(key, label, options = {}) {
            const id = 'f' + (++seq);
            const picker = el('input', { type: 'color', 'aria-label': label });
            const node = this.input(key, { type: 'text', class: 'form-input', id, maxlength: 40, spellcheck: 'false' }, (n) => n.value.trim());
            this.bind((values) => { if (HEX.test(values[key])) picker.value = values[key].toLowerCase(); });
            picker.addEventListener('input', () => this.set(key, picker.value));
            return this.field(label, el('div', { class: 'input-row' }, picker, node), { ...options, id });
        }

        select(key, label, choices, options = {}) {
            const id = 'f' + (++seq);
            const node = el('select', { class: 'form-select', id }, choices.map((c) => el('option', { value: String(c.value) }, c.label)));
            this.bind((values) => { node.value = String(values[key]); });
            node.addEventListener('change', () => {
                const picked = choices.find((c) => String(c.value) === node.value);
                if (picked) this.set(key, picked.value);
            });
            return this.field(label, node, { ...options, id });
        }

        tabs(key, label, choices, options = {}) {
            const buttons = choices.map((c) => el('button', { type: 'button', class: 'page-tab', onclick: () => this.set(key, c.value) }, c.label));
            this.bind((values) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(String(choices[i].value) === String(values[key])))));
            return this.field(label, el('div', { class: 'page-tabs', role: 'group', 'aria-label': label }, buttons), options);
        }

        choice(key, label, choices, options = {}) {
            const name = 'f' + (++seq);
            const cards = choices.map((c) => el('label', { class: 'choice' + (c.image ? ' has-image' : '') },
                c.image ? el('img', { src: c.image, alt: '', loading: 'lazy' }) : null,
                el('span', { class: 'choice-label' },
                    el('input', { type: 'radio', name, onchange: () => this.set(key, c.value) }),
                    el('span', null, c.label))));
            this.bind((values) => cards.forEach((card, i) => {
                const active = String(choices[i].value) === String(values[key]);
                card.classList.toggle('active', active);
                card.querySelector('input').checked = active;
            }));
            return this.field(label, el('div', { class: 'choice-grid', role: 'radiogroup', 'aria-label': label }, cards), options);
        }

        toggle(key, label, options = {}) {
            const { on = true, off = false } = options;
            const node = el('input', { type: 'checkbox', role: 'switch', onchange: () => this.set(key, node.checked ? on : off) });
            this.bind((values) => { node.checked = String(values[key]) === String(on); });
            return this.field(null, el('label', { class: 'switch-row' }, el('span', null, label), node), options);
        }

        size(key, label = '字體大小', options = {}) {
            const id = 'f' + (++seq);
            const node = el('input', { type: 'number', class: 'form-input', id, min: 1, max: options.max || 2000 });
            const unit = el('select', { class: 'form-select is-unit', 'aria-label': label + '單位' }, ['px', '%', 'rem'].map((u) => el('option', { value: u }, u)));
            const commit = () => {
                const value = clamp(Number.isFinite(node.valueAsNumber) ? node.valueAsNumber : parseSize(this.values[key], this.defaults[key]).value, 1, options.max || 2000);
                this.set(key, unit.value === 'px' ? String(value) : value + unit.value);
            };
            this.bind((values) => {
                const size = parseSize(values[key], this.defaults[key]);
                if (document.activeElement !== node) node.value = size.value;
                if (![...unit.options].some((o) => o.value === size.unit)) unit.append(el('option', { value: size.unit }, size.unit));
                unit.value = size.unit;
            });
            node.addEventListener('input', () => { if (node.valueAsNumber >= 1) commit(); });
            node.addEventListener('change', commit);
            unit.addEventListener('change', commit);
            return this.field(label, el('div', { class: 'input-row' }, node, unit), { ...options, id });
        }

        font(key, label = '字體', options = {}) {
            const id = 'f' + (++seq);
            const list = el('datalist', { id: id + 'l' });
            const node = this.input(key, { type: 'text', class: 'form-input', id, list: id + 'l', maxlength: 200, placeholder: options.placeholder || '預設字體' }, (n) => n.value);
            const button = el('button', { type: 'button', class: 'btn btn-icon', title: '讀取電腦裡的字型', 'aria-label': '讀取電腦裡的字型' }, icon('fonts'));
            button.addEventListener('click', async () => {
                button.disabled = true;
                try {
                    const fonts = await global.queryLocalFonts();
                    const names = [...new Set(fonts.map((f) => f.family))].sort((a, b) => a.localeCompare(b, 'zh-Hant'));
                    list.replaceChildren(...names.map((n) => el('option', { value: n })));
                    toast(`已讀取 ${names.length} 個字型，點輸入框就能選`, 'info');
                } catch (e) {
                    toast('讀不到電腦裡的字型，請直接輸入字型名稱', 'warning');
                }
                button.disabled = false;
            });
            return this.field(label, el('div', { class: 'input-row' }, node, button, list), { ...options, id });
        }

        lines(key, options = {}) {
            const separator = options.separator || '[BR]';
            const box = el('div');
            const toList = (values) => (Array.isArray(values[key]) ? values[key] : String(values[key] || '').split(separator));
            const commit = (list) => this.set(key, Array.isArray(this.defaults[key]) ? list : list.join(separator));
            const lines = () => [...box.querySelectorAll('.list-row:not(.nk-leaving)')];
            const inputs = () => lines().map((line) => line.querySelector('input'));
            const row = (value) => {
                const node = el('input', { type: 'text', class: 'form-input', placeholder: options.placeholder || '輸入文字', maxlength: 2000, value });
                node.addEventListener('input', () => commit(inputs().map((n) => n.value)));
                const remove = el('button', { type: 'button', class: 'btn btn-icon btn-ghost danger-text', title: '刪除這一行' }, icon('trash'));
                const line = el('div', { class: 'list-row' }, node, remove);
                remove.addEventListener('click', () => leave(line, () => {
                    line.remove();
                    commit(inputs().map((n) => n.value));
                }));
                return line;
            };
            this.bind((values) => {
                const list = toList(values);
                const current = inputs();
                if (current.length !== list.length) box.replaceChildren(...list.map(row));
                else list.forEach((value, i) => { if (current[i].value !== value) current[i].value = value; });
                lines().forEach((r, i) => {
                    r.querySelector('input').setAttribute('aria-label', `第 ${i + 1} 行`);
                    r.querySelector('button').setAttribute('aria-label', `刪除第 ${i + 1} 行`);
                    r.querySelector('button').disabled = list.length <= 1;
                });
            });
            const add = el('button', { type: 'button', class: 'btn btn-sm' }, icon('plus-lg'), options.addLabel || '新增一行');
            add.addEventListener('click', () => {
                commit([...inputs().map((n) => n.value), '']);
                inputs().at(-1).focus();
            });
            return this.field(options.label, el('div', null, box, add), options);
        }
    }

    NkForm.parseSize = parseSize;
    global.NkForm = NkForm;
})(window);
