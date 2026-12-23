(function () {
    'use strict';

    const DEFAULTS = {
        seconds: 'false',
        size: '100%',
        color: '#91beff',
        offColor: '#9d9ea0',
        offOpacity: '0.1'
    };
    const SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
    const root = document.documentElement.style;
    let clock = null;

    function hexColor(raw, fallback) {
        const value = String(raw === undefined || raw === null ? '' : raw).trim().replace(/^(%23|#)/, '');
        if (/^[0-9a-f]{3}$/i.test(value)) return '#' + value.replace(/./g, '$&$&');
        if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value)) return '#' + value;
        return NkTool.color(value, fallback);
    }

    function rgba(hex, opacity) {
        const value = /^#[0-9a-f]{6}/i.test(hex) ? hex : DEFAULTS.offColor;
        const channels = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
        return `rgba(${channels.join(', ')}, ${opacity})`;
    }

    function build() {
        const digits = [...document.querySelectorAll('#output .digit')];
        const parts = digits.map((digit) => [...'abcdefg'].map((name) => {
            const node = NekoUI.el('div', { class: `segment ${'adg'.includes(name) ? 'seg-h' : 'seg-v'} seg-${name}`, 'data-seg': name });
            digit.append(node);
            return [name, node];
        }));
        const dots = [...document.querySelectorAll('#output .colon-dot')];

        function showTime() {
            const now = new Date();
            const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');
            parts.forEach((segments, i) => segments.forEach(([name, node]) => node.classList.toggle('on', SEGMENTS[time[i]].includes(name))));
        }
        function blink() {
            const on = Math.floor(Date.now() / 500) % 2 === 0;
            dots.forEach((dot) => dot.classList.toggle('on', on));
        }

        showTime();
        blink();
        setInterval(showTime, 1000);
        setInterval(blink, 500);
        return {
            face: document.getElementById('clock'),
            seconds: [document.getElementById('colon-2'), document.getElementById('group-ss')]
        };
    }

    NkTool.start({
        widgetId: 'digital-time',
        defaults: DEFAULTS,
        preview: { width: 800, height: 240 },

        fromParams(params) {
            const out = {};
            const names = { color: 'color', 'off-color': 'offColor', 'off-opacity': 'offOpacity', size: 'size' };
            if (params.has('seconds')) out.seconds = ['1', 'true', 'yes'].includes(params.get('seconds').toLowerCase()) ? 'true' : 'false';
            for (const [name, key] of Object.entries(names)) {
                if (params.has(name)) out[key] = params.get(name);
            }
            return Object.keys(out).length ? out : null;
        },

        toParams(config) {
            const out = { color: config.color.replace('#', ''), 'off-color': config.offColor.replace('#', ''), 'off-opacity': config.offOpacity };
            if (config.seconds === 'true') out.seconds = '1';
            if (config.size !== DEFAULTS.size) out.size = config.size;
            return out;
        },

        normalize(config) {
            const size = NkForm.parseSize(config.size, DEFAULTS.size);
            return {
                ...config,
                seconds: String(config.seconds) === 'true' ? 'true' : 'false',
                size: size.value + size.unit,
                color: hexColor(config.color, DEFAULTS.color),
                offColor: hexColor(config.offColor, DEFAULTS.offColor),
                offOpacity: String(NkTool.number(config.offOpacity, 0.1, 0, 1))
            };
        },

        render(config) {
            clock = clock || build();
            clock.seconds.forEach((node) => node.classList.toggle('hidden', config.seconds !== 'true'));

            const { value, unit } = NkForm.parseSize(config.size, DEFAULTS.size);
            const scale = Math.min(20, Math.max(0.01, unit === 'rem' ? value : value / 100));
            clock.face.style.transform = scale === 1 ? '' : `scale(${scale})`;

            root.setProperty('--on', config.color);
            root.setProperty('--on-glow', config.color);
            root.setProperty('--off', rgba(config.offColor, config.offOpacity));
        },

        form: (f) => [
            f.section('時間', f.toggle('seconds', '顯示秒數', { on: 'true', off: 'false' })),
            f.section('外觀',
                f.grid(f.color('color', '亮燈顏色'), f.color('offColor', '未亮顏色'), f.size('size', '大小', { hint: '100% 是原本的大小。' })),
                f.range('offOpacity', '未亮不透明度', { min: 0, max: 1, step: 0.01 }))
        ]
    });
})();
