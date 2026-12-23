(function () {
    'use strict';

    const DEFAULTS = {
        y: '',
        end: '🎉 [y] 新年快樂！',
        color: '#ffffff',
        outline: '#202020',
        font: '',
        size: '50'
    };
    const DAY_MS = 86400000;
    const pad = (n) => String(n).padStart(2, '0');

    let config = null;
    let goal = null;
    let goalKey = '';
    let ticker = 0;

    function yearOf(raw) {
        const year = parseInt(raw, 10);
        if (!(year >= 1 && year <= 9999)) return 0;
        return year < 100 ? year + 2000 : year;
    }

    function setVar(name, value) {
        if (value) document.documentElement.style.setProperty(name, value);
        else document.documentElement.style.removeProperty(name);
    }

    function tick() {
        if (goal.auto && Date.now() >= goal.at + DAY_MS) goal = findGoal();
        const left = goal.at - Date.now();
        let text = (config.end || DEFAULTS.end).replace(/\[y\]/g, String(goal.year));
        if (left > 0) {
            const seconds = Math.floor(left / 1000);
            const days = Math.floor(seconds / 86400);
            text = `距離 ${goal.year} 還有${days > 0 ? ` ${pad(days)} 天` : ''} ${pad(Math.floor((seconds % 86400) / 3600))} 時 ${pad(Math.floor((seconds % 3600) / 60))} 分 ${pad(seconds % 60)} 秒`;
        }
        const node = document.getElementById('timer');
        if (node.textContent !== text) node.textContent = text;
    }

    function findGoal() {
        const fixed = yearOf(config.y);
        const year = fixed || new Date().getFullYear() + 1;
        return { year, at: new Date(year, 0, 1).getTime(), auto: !fixed };
    }

    NkTool.start({
        widgetId: 'years',
        defaults: DEFAULTS,
        preview: { width: 1280, height: 240 },

        fromParams(params) {
            const out = {};
            for (const key of Object.keys(DEFAULTS)) {
                if (params.has(key)) out[key] = params.get(key);
            }
            return Object.keys(out).length ? out : null;
        },

        toParams(values) {
            return Object.fromEntries(Object.keys(DEFAULTS).filter((key) => values[key] && values[key] !== DEFAULTS[key]).map((key) => [key, values[key]]));
        },

        normalize(values) {
            const out = { ...values };
            for (const key of Object.keys(DEFAULTS)) out[key] = String(out[key]);
            out.y = out.y.trim();
            return out;
        },

        render(next) {
            config = next;
            const color = NkTool.color(config.color, DEFAULTS.color);
            const outline = NkTool.color(config.outline, DEFAULTS.outline);
            const size = NkTool.fontSize(config.size, '50px');
            setVar('--timer-font-color', color.toLowerCase() === DEFAULTS.color ? '' : color);
            setVar('--timer-outline-color', outline.toLowerCase() === DEFAULTS.outline ? '' : outline);
            setVar('--timer-font-family', config.font.trim() ? NkTool.fontFamily(config.font, '"Noto Sans JP", "Noto Sans TC", sans-serif') : '');
            setVar('--timer-font-size', size === '50px' ? '' : size);

            if (!goal || config.y !== goalKey) {
                goalKey = config.y;
                goal = findGoal();
            }
            clearInterval(ticker);
            tick();
            ticker = setInterval(tick, 1000);
        },

        form: (f) => [
            f.section('倒數目標',
                f.text('y', '目標年份', { maxlength: 4, placeholder: String(new Date().getFullYear() + 1), hint: '留空會自動用明年，過了元旦會換成下一年。' }),
                f.text('end', '結束訊息', { maxlength: 200, placeholder: DEFAULTS.end, hint: '[y] 會換成目標年份。' })),
            f.section('外觀',
                f.grid(f.color('color', '文字顏色'), f.color('outline', '外框顏色')),
                f.grid(f.font('font'), f.size('size')))
        ]
    });
})();
