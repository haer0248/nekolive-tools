(function () {
    'use strict';

    const OUTPUT_PAGE = '/xmas-countdown/obs.html';
    const STYLES = [
        { value: 'snow', label: '雪夜', info: '深藍夜空飄著雪，四格數字上積了一層雪。建議尺寸 1280 × 720。' },
        { value: 'lights', label: '聖誕燈串', info: '頂端掛一排會閃的彩色燈泡，天數放大顯示。建議尺寸 1280 × 720。' },
        { value: 'card', label: '聖誕卡片', info: '紅白拐杖糖邊框的卡片，適合放在畫面角落。建議尺寸 720 × 720。' },
        { value: 'bar', label: '小橫條', info: '一行就看完，放在直播畫面上方或下方剛好。建議尺寸 580 × 124。' },
        { value: 'text', label: '純文字', info: '只有一行字，背景透明，可以改顏色和字體。建議尺寸 1280 × 80。' }
    ];
    const TARGETS = [
        { value: 'day', label: '聖誕節' },
        { value: 'eve', label: '平安夜' },
        { value: 'custom', label: '自訂日期' }
    ];
    const SNOW = [
        { value: '', label: '依樣式預設' },
        { value: '1', label: '開啟' },
        { value: '0', label: '關閉' }
    ];
    const DEFAULTS = {
        style: 'snow',
        target: 'day',
        customDate: '',
        title: '',
        end: '',
        snow: '',
        transparent: false,
        color: '#ffffff',
        outline: '#202020',
        font: '',
        size: '50'
    };
    const PARAMS = ['style', 'target', 'title', 'end', 'snow', 'transparent', 'color', 'outline', 'font', 'size'];
    const isText = (v) => v.style === 'text';

    function pick(value, choices, fallback) {
        return choices.some((c) => c.value === value) ? value : fallback;
    }

    function short(value) {
        return typeof value === 'string' ? value.trim().slice(0, 40) : '';
    }

    function changed(config, key, css) {
        return config[key] === DEFAULTS[key] ? '' : css;
    }

    NkTool.start({
        widgetId: 'xmas-countdown',
        outputPage: OUTPUT_PAGE,
        defaults: DEFAULTS,
        preview: { width: 1280, height: 720 },

        fromParams(params) {
            if (!PARAMS.some((key) => params.has(key))) return null;
            const config = {};
            for (const key of ['style', 'title', 'end', 'color', 'outline', 'font', 'size']) {
                if (params.has(key)) config[key] = params.get(key);
            }
            const target = (params.get('target') || '').trim();
            if (NekoXmas.parseDate(target)) Object.assign(config, { target: 'custom', customDate: target });
            else if (target === 'eve') config.target = 'eve';
            if (params.has('snow')) config.snow = params.get('snow') === '1' ? '1' : '0';
            config.transparent = params.get('transparent') === '1';
            return config;
        },

        toParams(config) {
            const params = { style: config.style };
            if (config.target === 'eve') params.target = 'eve';
            if (config.target === 'custom' && NekoXmas.parseDate(config.customDate)) params.target = config.customDate;
            for (const key of ['title', 'end', 'snow']) if (config[key]) params[key] = config[key];
            if (config.transparent) params.transparent = '1';
            if (isText(config)) {
                for (const key of ['color', 'outline', 'font', 'size']) if (config[key] !== DEFAULTS[key]) params[key] = config[key];
            }
            return params;
        },

        normalize(config) {
            return {
                style: pick(config.style, STYLES, DEFAULTS.style),
                target: pick(config.target, TARGETS, DEFAULTS.target),
                customDate: NekoXmas.parseDate(config.customDate) ? config.customDate.trim() : '',
                title: short(config.title),
                end: short(config.end),
                snow: pick(config.snow, SNOW, DEFAULTS.snow),
                transparent: config.transparent === true,
                color: NkTool.color(config.color, DEFAULTS.color),
                outline: NkTool.color(config.outline, DEFAULTS.outline),
                font: typeof config.font === 'string' ? config.font.trim().slice(0, 200) : '',
                size: String(config.size)
            };
        },

        render(config) {
            NekoXmas.render({
                ...config,
                color: changed(config, 'color', config.color),
                outline: changed(config, 'outline', config.outline),
                font: config.font ? NkTool.fontFamily(config.font) : '',
                fontSize: changed(config, 'size', NkTool.fontSize(config.size, ''))
            });
        },

        form(f) {
            const info = f.note('');
            f.bind((v) => { info.textContent = (STYLES.find((s) => s.value === v.style) || STYLES[0]).info; });
            return [
                f.section('樣式',
                    f.choice('style', '選一種樣式', STYLES.map((s) => ({ ...s, image: `/static/xmas-countdown/${s.value}.jpg` }))),
                    info),
                f.section('倒數',
                    f.tabs('target', '倒數到', TARGETS),
                    f.datetime('customDate', '日期', { type: 'date', when: (v) => v.target === 'custom', hint: '從這一天的 00:00 開始算到了。沒填會倒數到聖誕節。' }),
                    f.grid(
                        f.text('title', '標題', { maxlength: 40, placeholder: '留空使用預設文字' }),
                        f.text('end', '結束文字', { maxlength: 40, placeholder: '留空使用預設文字', hint: '[y] 會換成年份' }))),
                f.section('外觀',
                    f.toggle('transparent', '背景透明', { when: (v) => !isText(v) }),
                    f.select('snow', '下雪', SNOW, { hint: '只有雪夜預設會下雪' })),
                f.sectionWhen(isText, '文字',
                    f.grid(f.color('color', '文字顏色'), f.color('outline', '外框顏色')),
                    f.grid(f.font('font', '字體', { placeholder: 'Noto Sans TC' }), f.size('size')))
            ];
        }
    });
})();
