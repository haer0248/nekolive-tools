(function () {
    'use strict';

    const OUTPUT_PAGE = '/newyear-countdown/obs.html';
    const SIMULATE_SECONDS = 15;
    const MAX_COLORS = 6;
    const NEW_COLORS = ['#ffd36b', '#91beff', '#ff7ad9', '#7dffb0', '#c38bff', '#ff9f43'];
    const STYLES = [
        { value: 'night', label: '星空', info: '閃爍的星空配上四格數字，煙火在背後綻開。建議尺寸 1280 × 720。' },
        { value: 'lights', label: '燈串', info: '頂端掛一排彩色燈泡，歸零後會閃得更快。建議尺寸 1280 × 720。' },
        { value: 'card', label: '賀卡', info: '深藍金邊的賀卡，適合放在畫面角落。建議尺寸 720 × 720。' },
        { value: 'bar', label: '小橫條', info: '一行就看完，放在直播畫面上方或下方剛好。建議尺寸 580 × 124。' }
    ];
    const TARGETS = [
        { value: 'newyear', label: '新年 1/1 00:00' },
        { value: 'custom', label: '自訂日期時間' }
    ];
    const FIREWORKS = [
        { value: '', label: '依樣式預設' },
        { value: '1', label: '開啟' },
        { value: '0', label: '關閉' }
    ];
    const DEFAULTS = {
        style: 'night',
        target: 'newyear',
        customDate: '',
        title: '',
        end: '',
        fireworks: '',
        shots: 36,
        final: true,
        transparent: false,
        accent: '',
        text: '',
        bg: '',
        fwColors: []
    };
    const PARAMS = ['style', 'target', 'title', 'end', 'fw', 'shots', 'final', 'transparent', 'accent', 'text', 'bg', 'fwc', 'test'];

    function pick(value, choices, fallback) {
        return choices.some((c) => c.value === value) ? value : fallback;
    }

    function short(value) {
        return typeof value === 'string' ? value.trim().slice(0, 40) : '';
    }

    function readDate(raw) {
        if (!NekoNewYear.parseDate(raw)) return '';
        const text = raw.trim().replace(' ', 'T');
        return text.length === 10 ? text + 'T00:00' : text;
    }

    function styleColor(f, key, label, hint) {
        const { el, icon } = NekoUI;
        const group = f.color(key, label, { hint });
        const picker = group.querySelector('input[type="color"]');
        group.querySelector('input[type="text"]').placeholder = '依樣式';
        const reset = el('button', { class: 'btn btn-ghost btn-icon', type: 'button', title: '改回樣式的顏色', 'aria-label': `${label}改回樣式的顏色`, onclick: () => f.set(key, '') }, icon('arrow-counterclockwise'));
        group.querySelector('.input-row').append(reset);
        f.bind((v) => {
            const own = NekoNewYear.hex(v[key]);
            picker.value = own || NekoNewYear.palette(v.style)[key];
            reset.disabled = !v[key];
        });
        return group;
    }

    function fireworkColors(f) {
        const { el, icon } = NekoUI;
        const list = el('div', { class: 'color-list' });
        const commit = (next) => f.set('fwColors', next);
        const add = el('button', { class: 'btn btn-sm', type: 'button', onclick: () => {
            const now = f.values.fwColors;
            commit([...now, NEW_COLORS.find((c) => !now.includes(c)) || NEW_COLORS[0]]);
        } }, icon('plus-lg'), '新增顏色');
        const row = (color, index) => el('div', { class: 'color-item' },
            el('input', { type: 'color', value: color, 'aria-label': `第 ${index + 1} 個煙火顏色`, oninput: (e) => commit(f.values.fwColors.map((c, i) => (i === index ? e.target.value : c))) }),
            el('button', { class: 'btn btn-ghost btn-icon btn-sm danger-text', type: 'button', title: '刪除這個顏色', 'aria-label': `刪除第 ${index + 1} 個煙火顏色`, onclick: () => commit(f.values.fwColors.filter((c, i) => i !== index)) }, icon('trash')));
        f.bind((v) => {
            const pickers = [...list.querySelectorAll('input')];
            if (pickers.length !== v.fwColors.length) list.replaceChildren(...v.fwColors.map(row));
            else pickers.forEach((node, i) => { if (node.value !== v.fwColors[i]) node.value = v.fwColors[i]; });
            list.hidden = !v.fwColors.length;
            add.disabled = v.fwColors.length >= MAX_COLORS;
        });
        return f.field('煙火與點綴', el('div', null, list, add), { hint: '煙火、燈泡和賀卡彩紙會輪流用這些顏色，最多 6 個。沒有加就是繽紛配色。' });
    }

    function addSimulator() {
        const { el, icon } = NekoUI;
        const stage = document.querySelector('.stage');
        const frame = stage.querySelector('iframe');
        let timer = 0;
        const send = (seconds) => frame.contentWindow.postMessage({ type: 'nk:simulate', seconds }, location.origin);
        const start = el('button', { class: 'btn btn-sm', type: 'button' });
        const stop = el('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, '停止模擬');
        const hint = el('p', { class: 'form-help', role: 'status' });
        const paint = (running) => {
            start.replaceChildren(icon(running ? 'arrow-repeat' : 'play-fill'), running ? '重新模擬' : `模擬倒數 ${SIMULATE_SECONDS} 秒`);
            stop.hidden = !running;
            hint.textContent = running ? `${SIMULATE_SECONDS} 秒後歸零，小橫條在模擬時也會放煙火。` : '先看看歸零和煙火的樣子，不會影響 OBS 畫面。';
        };
        const finish = () => {
            clearTimeout(timer);
            send(0);
            paint(false);
        };
        start.addEventListener('click', () => {
            clearTimeout(timer);
            send(SIMULATE_SECONDS);
            paint(true);
            timer = setTimeout(finish, (SIMULATE_SECONDS + form.values.shots * .5 + 8) * 1000);
        });
        stop.addEventListener('click', finish);
        paint(false);
        stage.after(el('div', { class: 'btn-row simulator' }, start, stop), hint);
    }

    let form = null;

    NkTool.start({
        widgetId: 'newyear-countdown',
        outputPage: OUTPUT_PAGE,
        defaults: DEFAULTS,
        preview: { width: 1280, height: 720 },

        fromParams(params) {
            if (!PARAMS.some((key) => params.has(key))) return null;
            const config = { transparent: params.get('transparent') === '1', final: params.get('final') !== '0' };
            for (const key of ['style', 'title', 'end', 'shots', 'accent', 'text', 'bg']) {
                if (params.has(key)) config[key] = params.get(key);
            }
            const date = readDate(params.get('target') || '');
            if (date) Object.assign(config, { target: 'custom', customDate: date });
            if (params.has('fw')) config.fireworks = params.get('fw') === '1' ? '1' : '0';
            if (params.has('fwc')) config.fwColors = params.get('fwc').split(',');
            return config;
        },

        toParams(config) {
            const params = { style: config.style };
            const date = config.target === 'custom' ? readDate(config.customDate) : '';
            if (date) params.target = date;
            for (const key of ['title', 'end']) if (config[key]) params[key] = config[key];
            if (config.fireworks) params.fw = config.fireworks;
            if (Number(config.shots) !== DEFAULTS.shots) params.shots = config.shots;
            if (!config.final) params.final = '0';
            for (const key of ['accent', 'text', 'bg']) {
                const color = NekoNewYear.hex(config[key]);
                if (color) params[key] = color.slice(1);
            }
            if (config.fwColors.length) params.fwc = config.fwColors.map((c) => c.slice(1)).join(',');
            if (config.transparent) params.transparent = '1';
            return params;
        },

        normalize(config) {
            return {
                style: pick(config.style, STYLES, DEFAULTS.style),
                target: pick(config.target, TARGETS, DEFAULTS.target),
                customDate: typeof config.customDate === 'string' ? readDate(config.customDate) : '',
                title: short(config.title),
                end: short(config.end),
                fireworks: pick(config.fireworks, FIREWORKS, DEFAULTS.fireworks),
                shots: NekoNewYear.readShots(config.shots),
                final: config.final !== false,
                transparent: config.transparent === true,
                accent: NekoNewYear.hex(config.accent),
                text: NekoNewYear.hex(config.text),
                bg: NekoNewYear.hex(config.bg),
                fwColors: NekoNewYear.readColors(config.fwColors)
            };
        },

        render(config) {
            NekoNewYear.render(config);
        },

        form(f) {
            form = f;
            const info = f.note('');
            f.bind((v) => { info.textContent = (STYLES.find((s) => s.value === v.style) || STYLES[0]).info; });
            return [
                f.section('樣式',
                    f.choice('style', '選一種樣式', STYLES.map((s) => ({ ...s, image: `/static/newyear-countdown/${s.value}.jpg` }))),
                    info),
                f.section('倒數',
                    f.tabs('target', '倒數到', TARGETS),
                    f.datetime('customDate', '日期時間', { when: (v) => v.target === 'custom', hint: '沒填會倒數到下一個 1/1。' }),
                    f.grid(
                        f.text('title', '標題', { maxlength: 40, placeholder: '留空使用預設文字', hint: '[y] 會換成年份' }),
                        f.text('end', '結束文字', { maxlength: 40, placeholder: '留空使用預設文字', hint: '[y] 會換成年份' })),
                    f.toggle('final', '最後 10 秒放大數字')),
                f.section('煙火',
                    f.grid(
                        f.select('fireworks', '放煙火', FIREWORKS, { hint: '小橫條預設不放煙火' }),
                        f.number('shots', '煙火發數', { min: 1, max: 200, hint: '1 到 200 發，大約每秒 2 發' }))),
                f.section('顏色',
                    f.grid(
                        styleColor(f, 'accent', '主色', '標題、單位、邊框和光暈'),
                        styleColor(f, 'text', '數字文字', '倒數數字和結束文字'),
                        styleColor(f, 'bg', '背景', '背景、賀卡底色和小橫條底色')),
                    fireworkColors(f),
                    f.toggle('transparent', '背景透明', { hint: '只留下倒數和煙火' }))
            ];
        }
    });

    if (form) addSimulator();
    else if (NkTool.isPreview) {
        window.addEventListener('message', (e) => {
            if (e.source === window.parent && e.origin === location.origin && e.data && e.data.type === 'nk:simulate') NekoNewYear.simulate(e.data.seconds, true);
        });
    } else NekoNewYear.simulate(new URLSearchParams(location.search).get('test'), false);
})();
