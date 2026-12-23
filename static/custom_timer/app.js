(function () {
    'use strict';

    const DEFAULTS = {
        y: '',
        m: '1',
        d: '1',
        t: '00:00:00',
        msg: '',
        end: '新年快樂！',
        color: '',
        outline: '',
        font: '',
        size: '16'
    };
    const DAY_MS = 86400000;
    const pad = (n) => String(n).padStart(2, '0');

    let config = null;
    let goal = null;
    let goalKey = '';
    let ticker = 0;

    function whole(raw, fallback, min, max) {
        const value = parseInt(raw, 10);
        return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
    }

    function yearOf(raw) {
        const year = whole(raw, 0, 0, 9999);
        return year > 0 && year < 100 ? year + 2000 : year;
    }

    function clockTime(raw) {
        const m = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(raw.trim());
        return m && m[1] < 24 && m[2] < 60 && (m[3] || 0) < 60 ? [m[1], m[2], m[3] || 0].map(pad).join(':') : '';
    }

    function daysIn(year, month) {
        return new Date(year, month, 0).getDate();
    }

    function findGoal(values) {
        const typed = yearOf(values.y);
        const year = typed || new Date().getFullYear() + 1;
        const time = clockTime(values.t);
        const plain = time && /^\d+$/.test(values.m) && /^\d+$/.test(values.d);
        const other = plain ? NaN : new Date(`${values.m || 1} ${values.d || 1}, ${year} ${values.t}`).getTime();
        if (!Number.isNaN(other)) return { year, at: other, auto: !typed };
        const month = whole(values.m, 1, 1, 12);
        const day = Math.min(whole(values.d, 1, 1, 31), daysIn(year, month));
        const [hours, minutes, seconds] = (time || DEFAULTS.t).split(':').map(Number);
        return { year, at: new Date(year, month - 1, day, hours, minutes, seconds).getTime(), auto: !typed };
    }

    function stripTags(text) {
        return text.slice(0, 2000).replace(/<[^<>]*>/g, '');
    }

    function setVar(name, value) {
        if (value) document.documentElement.style.setProperty(name, value);
        else document.documentElement.style.removeProperty(name);
    }

    function tick() {
        if (goal.auto && Date.now() >= goal.at + DAY_MS) goal = findGoal(config);
        const left = goal.at - Date.now();
        let text = stripTags(config.end) || DEFAULTS.end;
        if (left >= 0) {
            const seconds = Math.floor(left / 1000);
            text = `${stripTags(config.msg) || `距離 ${goal.year} 還有`} ${Math.floor(seconds / 86400)} 天 ${pad(Math.floor((seconds % 86400) / 3600))} 時 ${pad(Math.floor((seconds % 3600) / 60))} 分 ${pad(seconds % 60)} 秒`;
        }
        const node = document.getElementById('timer');
        if (node.textContent !== text) node.textContent = text;
    }

    NkTool.start({
        widgetId: 'custom-timer',
        defaults: DEFAULTS,
        preview: { width: 640, height: 180 },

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
            for (const key of ['y', 'm', 'd', 't']) out[key] = out[key].trim() || DEFAULTS[key];
            out.t = clockTime(out.t) || out.t;
            return out;
        },

        render(next) {
            config = next;
            const outline = NkTool.color(config.outline, '');
            const size = NkTool.fontSize(config.size, '16px');
            setVar('--timer-font-color', NkTool.color(config.color, ''));
            setVar('--timer-outline-color', outline);
            setVar('--timer-font-family', config.font.trim() ? NkTool.fontFamily(config.font, '"Noto Sans JP", "Noto Sans TC", sans-serif') : '');
            setVar('--timer-font-size', size === '16px' ? '' : size);
            document.getElementById('timer').classList.toggle('has-outline', !!outline);

            const key = JSON.stringify([config.y, config.m, config.d, config.t]);
            if (key !== goalKey) {
                goalKey = key;
                goal = findGoal(config);
            }
            clearInterval(ticker);
            tick();
            ticker = setInterval(tick, 1000);
        },

        form(f) {
            const message = f.text('msg', '倒數中的文字', { maxlength: 200 });
            f.bind((values) => { message.querySelector('input').placeholder = `距離 ${findGoal(values).year} 還有`; });
            const missingDay = (v) => whole(v.d, 1, 1, 31) > daysIn(findGoal(v).year, whole(v.m, 1, 1, 12));
            return [
                f.section('倒數目標',
                    f.grid(
                        f.text('y', '年', { maxlength: 4, placeholder: '明年', hint: '留空會自動用明年。' }),
                        f.number('m', '月', { min: 1, max: 12 }),
                        f.number('d', '日', { min: 1, max: 31 }),
                        f.datetime('t', '時間', { type: 'time', step: 1 })),
                    f.field(null, f.note('這個月沒有這一天，會倒數到當月最後一天。'), { when: missingDay })),
                f.section('文字',
                    message,
                    f.text('end', '時間到的文字', { maxlength: 200, placeholder: DEFAULTS.end })),
                f.section('外觀',
                    f.grid(
                        f.color('color', '文字顏色', { hint: '留空就用預設的黑色。' }),
                        f.color('outline', '外框顏色', { hint: '留空就不加外框。' })),
                    f.grid(f.font('font'), f.size('size')))
            ];
        }
    });
})();
