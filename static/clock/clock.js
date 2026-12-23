(function (global) {
    'use strict';

    const root = document.documentElement;
    const el = global.NekoUI.el;

    const DEFAULTS = {
        style: 'simple',
        font: '',
        size: '100%',
        showWeek: false,
        weekLang: 'en',
        bg: true,
        bgOpacity: 0.4,
        textColor: '#ffffff',
        cardBorderColor: '#ffffff',
        cardBorderWidth: 3,
        neonGlowColor: '#6e50c0',
        show12h: true,
        neonLang: 'en',
        weekLong: true,
        position: 'left-bottom'
    };
    const CHOICES = {
        style: ['simple', 'dateEmoji', 'compactCard', 'neon', 'fullString', 'unixDate'],
        weekLang: ['en', 'tw', 'jp'],
        neonLang: ['en', 'zh-TW', 'ja-JP'],
        position: ['left-top', 'left-bottom', 'right-top', 'right-bottom']
    };
    const LABELS = {
        simple: '簡約方塊',
        dateEmoji: '日期＋時間',
        compactCard: '日期卡片',
        neon: '霓虹',
        fullString: '完整字串',
        unixDate: 'Unix 時間'
    };
    const WEEK = {
        en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        tw: ['日', '一', '二', '三', '四', '五', '六'],
        jp: ['日', '月', '火', '水', '木', '金', '土']
    };
    const NEON_WEEK = {
        long: {
            en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
            'zh-TW': ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
            'ja-JP': ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日']
        },
        short: {
            en: ['Sun.', 'Mon.', 'Tue.', 'Wed.', 'Thu.', 'Fri.', 'Sat.'],
            'zh-TW': ['日', '一', '二', '三', '四', '五', '六'],
            'ja-JP': ['日', '月', '火', '水', '木', '金', '土']
        }
    };

    const pad = (n) => String(n).padStart(2, '0');
    const pick = (key, value) => (CHOICES[key].includes(value) ? value : DEFAULTS[key]);
    const flag = (value, fallback) => (value === true || value === 'true' ? true : value === false || value === 'false' ? false : fallback);
    const unixTime = (now) => Math.floor(now.getTime() / 1000);
    const dateTime = (now) => now.toLocaleString('zh-tw', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    });

    function hexColor(raw, fallback) {
        const value = String(raw === undefined || raw === null ? '' : raw).trim().replace(/^%23/, '#');
        return global.NkTool.color(/^([0-9a-f]{3}|[0-9a-f]{8})$/i.test(value) ? '#' + value : value, fallback);
    }

    function normalize(config) {
        const { number } = global.NkTool;
        const size = global.NkForm.parseSize(config.size, DEFAULTS.size);
        const out = { ...config };
        for (const key of Object.keys(CHOICES)) out[key] = pick(key, config[key]);
        for (const key of ['showWeek', 'bg', 'show12h', 'weekLong']) out[key] = flag(config[key], DEFAULTS[key]);
        for (const key of ['textColor', 'cardBorderColor', 'neonGlowColor']) out[key] = hexColor(config[key], DEFAULTS[key]);
        out.font = String(config.font || '');
        out.size = size.value + size.unit;
        out.bgOpacity = number(config.bgOpacity, DEFAULTS.bgOpacity, 0, 1);
        out.cardBorderWidth = number(config.cardBorderWidth, DEFAULTS.cardBorderWidth, 0, 20);
        return out;
    }

    function fromParams(params, style) {
        const out = {};
        const has = (key) => params.has(key);
        if (has('style')) out.style = pick('style', params.get('style'));
        if (style) out.style = style;
        if (has('week')) {
            out.showWeek = !!params.get('week');
            out.weekLang = pick('weekLang', params.get('week'));
        }
        if (has('opacity')) {
            const raw = params.get('opacity');
            const alpha = raw ? Number(raw) / 10 : DEFAULTS.bgOpacity;
            out.bg = Number.isFinite(alpha);
            if (out.bg) out.bgOpacity = Math.min(1, Math.max(0, alpha));
        }
        if (has('apm')) out.show12h = params.get('apm') !== 'false';
        if (has('long')) out.weekLong = params.get('long') !== 'false';
        if (has('lang')) out.neonLang = pick('neonLang', params.get('lang'));
        if (has('position')) out.position = pick('position', params.get('position'));
        if (has('color')) out.textColor = hexColor(params.get('color'), DEFAULTS.textColor);
        if (has('neon')) out.neonGlowColor = hexColor(params.get('neon'), DEFAULTS.neonGlowColor);
        if (has('border')) out.cardBorderColor = hexColor(params.get('border'), DEFAULTS.cardBorderColor);
        if (has('border-width')) out.cardBorderWidth = params.get('border-width');
        if (has('font')) out.font = params.get('font');
        if (has('size')) out.size = params.get('size');
        return Object.keys(out).length ? out : null;
    }

    function toParams(raw) {
        const config = normalize(raw);
        const out = { style: config.style };
        const color = (key, value, fallback) => {
            if (value.toLowerCase() !== fallback) out[key] = value.replace(/^#/, '');
        };
        if (config.style === 'dateEmoji') {
            if (config.showWeek) out.week = config.weekLang;
            out.opacity = config.bg ? String(Math.round(config.bgOpacity * 1000) / 100) : 'none';
        }
        if (config.style === 'compactCard') {
            color('border', config.cardBorderColor, DEFAULTS.cardBorderColor);
            if (config.cardBorderWidth !== DEFAULTS.cardBorderWidth) out['border-width'] = String(config.cardBorderWidth);
        }
        if (config.style === 'neon') {
            out.apm = String(config.show12h);
            out.lang = config.neonLang;
            out.long = String(config.weekLong);
            out.position = config.position;
            color('neon', config.neonGlowColor, DEFAULTS.neonGlowColor);
        }
        if (config.style === 'compactCard' || config.style === 'neon') color('color', config.textColor, DEFAULTS.textColor);
        if (config.font) out.font = config.font;
        if (config.size !== DEFAULTS.size) out.size = config.size;
        return out;
    }

    function text(node, value) {
        if (node.textContent !== value) node.textContent = value;
    }

    const SCENES = {
        simple() {
            const time = el('div', { 'data-time': true });
            return { nodes: [time], tick: (now) => text(time, pad(now.getHours()) + ':' + pad(now.getMinutes())) };
        },
        dateEmoji() {
            const time = el('div', { 'data-time': true });
            return {
                nodes: [time],
                tick(now, config) {
                    const date = [pad(now.getFullYear()), pad(now.getMonth() + 1), pad(now.getDate())].join('/');
                    const week = config.showWeek ? ` ${WEEK[config.weekLang][now.getDay()]} ` : '  ';
                    text(time, `📆 ${date}${week}🕒 ${[now.getHours(), now.getMinutes(), now.getSeconds()].map(pad).join(':')}`);
                }
            };
        },
        compactCard() {
            const date = el('p', { 'data-date': true });
            const time = el('p', { 'data-time': true });
            return {
                nodes: [el('div', { id: 'box' }, el('div', { class: 'date' }, date), el('div', { class: 'time' }, time))],
                tick(now) {
                    text(date, pad(now.getMonth() + 1) + '/' + pad(now.getDate()));
                    text(time, pad(now.getHours()) + ':' + pad(now.getMinutes()));
                }
            };
        },
        neon() {
            const time = el('span', { class: 'time' });
            const apm = el('span', { class: 'apm' });
            const date = el('span', { class: 'date' });
            const clock = el('div', { id: 'clock' }, time);
            const box = el('div', { id: 'box', class: 'box' }, clock, el('div', { id: 'date' }, date));
            return {
                nodes: [box],
                tick(now, config) {
                    const hour = now.getHours();
                    box.className = 'box ' + config.position;
                    if (config.show12h !== apm.isConnected) {
                        if (config.show12h) clock.append(apm);
                        else apm.remove();
                    }
                    text(time, pad(config.show12h ? hour % 12 || 12 : hour) + ':' + pad(now.getMinutes()));
                    text(apm, hour < 12 ? 'AM' : 'PM');
                    const week = NEON_WEEK[config.weekLong ? 'long' : 'short'][config.neonLang][now.getDay()];
                    text(date, `${[now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('/')} ⁞ ${week}`);
                }
            };
        },
        fullString() {
            const time = el('div', { 'data-time': true });
            return { nodes: [time], tick: (now) => text(time, '🕛 ' + now.toString()) };
        },
        unixDate() {
            const unix = document.createTextNode('');
            const date = document.createTextNode('');
            return {
                nodes: [el('div', { 'data-time': true }, unix, el('br'), date)],
                tick(now) {
                    text(unix, 'Unix Time: ' + unixTime(now));
                    text(date, 'Date Time: ' + dateTime(now));
                }
            };
        }
    };

    let scene = null;
    let sceneStyle = '';
    let current = null;
    let timer = 0;

    function setVar(name, value) {
        if (value === null) root.style.removeProperty(name);
        else root.style.setProperty(name, value);
    }

    function scaleOf(size) {
        const { value, unit } = global.NkForm.parseSize(size, DEFAULTS.size);
        return Math.min(20, Math.max(0.01, unit === 'rem' ? value : value / 100));
    }

    function changed(config, key) {
        return String(config[key]).toLowerCase() === String(DEFAULTS[key]) ? null : config[key];
    }

    function tick() {
        scene.tick(new Date(), current);
    }

    function render(raw) {
        const config = normalize({ ...DEFAULTS, ...raw });
        current = config;
        if (config.style !== sceneStyle) {
            sceneStyle = config.style;
            scene = SCENES[sceneStyle]();
            root.dataset.clock = sceneStyle;
            document.getElementById('output').replaceChildren(...scene.nodes);
        }

        const scale = scaleOf(config.size);
        root.classList.toggle('is-scaled', scale !== 1);
        setVar('--clock-scale', scale === 1 ? null : String(scale));
        setVar('--color', changed(config, 'textColor'));
        setVar('--neon-color', changed(config, 'neonGlowColor'));
        setVar('--color-main', changed(config, 'textColor'));
        setVar('--color-border', changed(config, 'cardBorderColor'));
        setVar('--color-border-px', config.cardBorderWidth === DEFAULTS.cardBorderWidth ? null : config.cardBorderWidth + 'px');
        document.body.style.fontFamily = config.font ? global.NkTool.fontFamily(config.font) : '';
        document.body.style.backgroundColor = config.style === 'dateEmoji' && config.bg ? `rgba(0, 0, 0, ${config.bgOpacity})` : '';

        tick();
        if (!timer) timer = setInterval(tick, 500);
    }

    global.NkClock = { DEFAULTS, LABELS, normalize, fromParams, toParams, render, unixTime, dateTime };
})(window);
