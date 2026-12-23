/*! @license Custom Non-Commercial | (c) 2026 Nekolive.net | contact@nekolive.net */
(function () {
    'use strict';

    const DEFAULTS = {
        mode: 'year',
        y: '',
        title: '',
        end: '',
        emoji: '🎉',
        hideCopyright: false,
        endTime: '',
        font: '',
        size: '100%'
    };
    const DAY_MS = 86400000;
    const MAX_SECONDS = 9999 * 86400 + 86399;
    const digits = { dk: '0', d0: '0', d1: '0', d2: '0', h0: '0', h1: '0', m0: '0', m1: '0', s0: '0', s1: '0' };
    const byId = (id) => document.getElementById(id);
    const pad = (n, length = 2) => String(n).padStart(length, '0');

    let config = null;
    let goal = null;
    let goalKey = '';
    let ticker = 0;
    let endTimer = 0;
    let ended = false;

    function localTime(raw) {
        const date = new Date(String(raw || '').trim().replace(/(\d{2}:\d{2}:\d{2}):00$/, '$1'));
        if (Number.isNaN(date.getTime()) || date.getFullYear() < 1 || date.getFullYear() > 9999) return '';
        return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
    }

    function yearOf(raw) {
        const year = parseInt(raw, 10);
        if (!(year >= 1 && year <= 9999)) return 0;
        return year < 100 ? year + 2000 : year;
    }

    function findGoal(values) {
        const custom = values.mode === 'custom' ? localTime(values.endTime) : '';
        if (custom) return { at: new Date(custom).getTime(), title: '距離目標時間還有', end: '時間到！', auto: false };
        const year = yearOf(values.y) || new Date().getFullYear() + 1;
        return { at: new Date(year, 0, 1).getTime(), title: `距離 ${year} 還有`, end: `${year} 新年快樂！`, auto: !yearOf(values.y) };
    }

    function scaleOf(raw) {
        const size = NkForm.parseSize(raw, DEFAULTS.size);
        return /rem|em/.test(size.unit) ? size.value : size.value / 100;
    }

    function setDigit(id, value) {
        if (digits[id] === value) return;
        digits[id] = value;
        const inner = byId(id);
        inner.classList.remove('flip-in', 'flip-out');
        void inner.offsetWidth;
        inner.classList.add('flip-out');
        setTimeout(() => {
            inner.textContent = value;
            inner.classList.remove('flip-out');
            inner.classList.add('flip-in');
            setTimeout(() => inner.classList.remove('flip-in'), 150);
        }, 150);
    }

    function setWidth(days) {
        const card = byId('card');
        card.classList.toggle('with-days', days > 0 && days < 100);
        card.classList.toggle('with-days-3', days >= 100 && days < 1000);
        card.classList.toggle('with-days-4', days >= 1000);
    }

    function paintTime(seconds) {
        const days = Math.floor(seconds / 86400);
        byId('daysGroup').style.display = days > 0 ? '' : 'none';
        byId('sepD').style.display = days > 0 ? '' : 'none';
        byId('d0box').style.display = days >= 100 ? '' : 'none';
        byId('dkbox').style.display = days >= 1000 ? '' : 'none';
        setWidth(days);

        const text = pad(days, 4) + pad(Math.floor((seconds % 86400) / 3600)) + pad(Math.floor((seconds % 3600) / 60)) + pad(seconds % 60);
        const ids = days > 0 ? Object.keys(digits) : Object.keys(digits).slice(4);
        ids.forEach((id, i) => setDigit(id, text[text.length - ids.length + i]));
    }

    function paintTexts() {
        byId('titleEl').textContent = config.title || goal.title;
        byId('celebrateText').textContent = config.end || goal.end;
        byId('celebrateEmoji').textContent = config.emoji || DEFAULTS.emoji;
    }

    function showEnd(value) {
        ended = value;
        byId('countdownView').style.display = value ? 'none' : 'flex';
        byId('celebrateView').style.display = value ? 'flex' : 'none';
        if (value) setWidth(0);
    }

    function tick() {
        const now = Date.now();
        if (ended) {
            if (goal.auto && now >= goal.at + DAY_MS) begin();
            return;
        }
        const left = Math.min(MAX_SECONDS, Math.max(0, Math.floor((goal.at - now) / 1000)));
        paintTime(left);
        if (left === 0 && !endTimer) endTimer = setTimeout(() => showEnd(true), 800);
    }

    function begin() {
        clearInterval(ticker);
        clearTimeout(endTimer);
        endTimer = 0;
        goal = findGoal(config);
        paintTexts();
        showEnd(Date.now() >= goal.at);
        tick();
        ticker = setInterval(tick, 1000);
    }

    NkTool.start({
        widgetId: 'countdown',
        defaults: DEFAULTS,
        preview: { width: 960, height: 540 },

        fromParams(params) {
            const out = {};
            for (const key of ['y', 'title', 'end', 'emoji', 'font', 'size']) {
                if (params.has(key)) out[key] = params.get(key);
            }
            if (params.has('y')) out.mode = 'year';
            if (params.has('end-time')) {
                out.endTime = params.get('end-time');
                out.mode = 'custom';
            }
            if (params.has('hide-copyright')) out.hideCopyright = true;
            return Object.keys(out).length ? out : null;
        },

        toParams(values) {
            const out = {};
            const time = values.mode === 'custom' ? localTime(values.endTime) : '';
            if (time) out['end-time'] = time.replace('T', ' ');
            if (values.mode === 'year' && values.y) out.y = values.y;
            for (const key of ['title', 'end', 'emoji', 'font']) {
                if (values[key]) out[key] = values[key];
            }
            if (values.size !== DEFAULTS.size) out.size = values.size;
            if (values.hideCopyright) out['hide-copyright'] = '1';
            return out;
        },

        normalize(values) {
            const out = { ...values };
            for (const key of ['y', 'title', 'end', 'emoji', 'font', 'size']) out[key] = String(out[key]).trim();
            out.mode = out.mode === 'custom' ? 'custom' : 'year';
            out.endTime = localTime(out.endTime);
            out.hideCopyright = out.hideCopyright === true || out.hideCopyright === 'true' || out.hideCopyright === '1';
            return out;
        },

        render(next) {
            config = next;
            document.body.style.fontFamily = config.font ? NkTool.fontFamily(config.font, '"Noto Sans JP", "Noto Sans TC", sans-serif') : '';
            const scale = scaleOf(config.size);
            byId('card').style.transform = scale === 1 ? '' : `scale(${scale})`;
            byId('copyright').style.display = config.hideCopyright ? 'none' : '';

            const key = JSON.stringify([config.mode, config.y, config.endTime]);
            if (key === goalKey) {
                paintTexts();
                return;
            }
            goalKey = key;
            begin();
        },

        form(f) {
            const title = f.text('title', '標題文字', { maxlength: 100 });
            const end = f.text('end', '結束文字', { maxlength: 100 });
            f.bind((values) => {
                const found = findGoal(values);
                title.querySelector('input').placeholder = found.title;
                end.querySelector('input').placeholder = found.end;
            });
            return [
                f.section('倒數目標',
                    f.tabs('mode', '倒數方式', [{ value: 'year', label: '每年倒數' }, { value: 'custom', label: '自訂目標時間' }]),
                    f.text('y', '倒數年份', { maxlength: 4, placeholder: String(new Date().getFullYear() + 1), hint: '留空會自動用明年。', when: (v) => v.mode === 'year' }),
                    f.datetime('endTime', '目標時間', { step: 1, hint: '可以設定到秒。沒有設定時會倒數到明年。', when: (v) => v.mode === 'custom' })),
                f.section('文字',
                    title,
                    f.grid(end, f.text('emoji', '結束畫面 Emoji', { maxlength: 20, placeholder: DEFAULTS.emoji })),
                    f.toggle('hideCopyright', '隱藏版權文字')),
                f.section('外觀', f.grid(f.font('font'), f.size('size', '整體大小', { hint: '100%、100 px、1 rem 都是原本大小。' })))
            ];
        }
    });
})();
