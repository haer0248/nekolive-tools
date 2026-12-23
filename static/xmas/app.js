(function () {
    'use strict';

    const DEFAULTS = {
        year: '',
        end: '',
        color: '#ffffff',
        outline: '#202020',
        font: '',
        size: '50'
    };
    const END_TEXT = '🎄 聖誕快樂！';

    let config = DEFAULTS;
    let ticker = 0;

    function readYear(raw) {
        const year = parseInt(raw, 10);
        return year > 0 && year <= 9999 ? String(year) : '';
    }

    function targetFor(now) {
        const next = now.getFullYear() + (now >= new Date(now.getFullYear(), 11, 26) ? 1 : 0);
        const target = new Date(2000, 11, 25);
        target.setFullYear(Number(config.year) || next);
        return target;
    }

    function tick() {
        const now = new Date();
        const target = targetFor(now);
        const left = Math.floor((target - now) / 1000);
        const pad = (n) => String(Math.floor(n)).padStart(2, '0');
        let text = (config.end || END_TEXT).replace(/\[y\]/g, String(target.getFullYear()));
        if (now < target) {
            text = '距離聖誕節還有';
            if (left >= 86400) text += ` ${pad(left / 86400)} 天`;
            text += ` ${pad(left % 86400 / 3600)} 時 ${pad(left % 3600 / 60)} 分 ${pad(left % 60)} 秒`;
        }
        const node = document.getElementById('timer');
        if (node.textContent !== text) node.textContent = text;
    }

    NkTool.start({
        widgetId: 'xmas',
        defaults: DEFAULTS,
        preview: { width: 1280, height: 160 },

        fromParams(params) {
            const names = { y: 'year', end: 'end', color: 'color', outline: 'outline', font: 'font', size: 'size' };
            const found = Object.keys(names).filter((key) => params.has(key));
            return found.length ? Object.fromEntries(found.map((key) => [names[key], params.get(key)])) : null;
        },

        toParams(values) {
            const params = {};
            if (readYear(values.year)) params.y = readYear(values.year);
            for (const key of ['end', 'color', 'outline', 'font', 'size']) if (values[key] !== DEFAULTS[key]) params[key] = values[key];
            return params;
        },

        normalize(values) {
            return {
                year: readYear(values.year),
                end: typeof values.end === 'string' ? values.end.trim().slice(0, 500) : '',
                color: NkTool.color(values.color, DEFAULTS.color),
                outline: NkTool.color(values.outline, DEFAULTS.outline),
                font: typeof values.font === 'string' ? values.font.trim().slice(0, 200) : '',
                size: String(values.size)
            };
        },

        render(next) {
            config = next;
            const root = document.documentElement.style;
            const node = document.getElementById('timer');
            const own = (key, css) => (next[key] === DEFAULTS[key] ? '' : css);
            root.setProperty('--timer-font-color', own('color', next.color));
            root.setProperty('--timer-outline-color', own('outline', next.outline));
            node.style.fontFamily = next.font ? NkTool.fontFamily(next.font, "'Noto Sans JP', sans-serif") : '';
            node.style.fontSize = own('size', NkTool.fontSize(next.size, ''));
            tick();
            if (!ticker) ticker = setInterval(tick, 250);
        },

        form: (f) => [
            f.section('倒數',
                f.grid(
                    f.text('year', '倒數到哪一年', { maxlength: 4, placeholder: '自動', hint: '倒數到那年的 12/25。留空就是今年，12/26 起換成明年。' }),
                    f.text('end', '結束訊息', { placeholder: END_TEXT, hint: '[y] 會換成年份' }))),
            f.section('外觀',
                f.grid(f.color('color', '文字顏色'), f.color('outline', '外框顏色')),
                f.grid(f.font('font', '字體', { placeholder: 'Noto Sans JP' }), f.size('size')))
        ]
    });
})();
