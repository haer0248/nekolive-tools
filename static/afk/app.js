(function () {
    'use strict';

    const DEFAULTS = {
        text: '離席中...',
        subtitle: 'Be right back...',
        style: 'fade',
        font: '',
        size: '100%',
        scifiColor: '#91beff'
    };
    const FONTS = {
        fade: "'俐方體11號', sans-serif",
        scifi: "'Share Tech Mono', 'Noto Sans TC', monospace"
    };
    const FADE_MS = 400;
    const CHAR_DELAY_MS = 100;
    const SHOW_MS = 10000;
    const FLICKER = [['0.3', 350], ['1', 300], ['0.2', 400], ['0.9', 250], ['0.1', 350], ['0.8', 300], ['0', 500]];

    const root = document.documentElement;
    const $ = (selector) => document.querySelector(selector);
    let timer = 0;
    let shown = '';

    function outline(radius) {
        return Array.from({ length: 51 }, (_, i) => `rgb(0, 0, 0) ${(Math.cos(i / 8) * radius).toFixed(5)}px ${(Math.sin(i / 8) * radius).toFixed(5)}px 0px`).join(', ');
    }

    function wait(ms) {
        return new Promise((resolve) => { timer = setTimeout(resolve, ms); });
    }

    function fade(nodes, opacity, ms) {
        for (const node of nodes) {
            node.style.transition = ms ? `opacity ${ms}ms ease` : 'none';
            node.style.opacity = opacity;
        }
    }

    async function playFade(config) {
        const subtitle = $('#subtitle');
        const chars = Array.from(config.text, (letter) => {
            const node = document.createElement('span');
            node.className = 'char';
            node.textContent = letter;
            return node;
        });
        const all = [...chars, subtitle];
        $('#chars').replaceChildren(...chars);
        subtitle.textContent = config.subtitle;

        for (;;) {
            fade(all, '0', 0);
            await wait(50);
            for (const [i, node] of chars.entries()) {
                await wait(i * CHAR_DELAY_MS);
                fade([node], '1', FADE_MS);
                await wait(FADE_MS);
            }
            fade([subtitle], '1', FADE_MS);
            await wait(SHOW_MS);
            for (const [opacity, ms] of FLICKER) {
                fade(all, opacity, ms);
                await wait(ms);
            }
            await wait(400);
        }
    }

    function showScifi(config) {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        $('.scifi-title').textContent = config.text;
        $('.scifi-subtitle').textContent = config.subtitle;
        $('.scifi-time').textContent = `${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    }

    function scaleOf(raw) {
        const size = NkForm.parseSize(raw, DEFAULTS.size);
        const scale = size.unit === 'rem' ? size.value : size.value / 100;
        return scale === 1 ? '' : `scale(${scale})`;
    }

    NkTool.start({
        widgetId: 'obs-afk',
        defaults: DEFAULTS,
        paramKeys: ['text', 'subtitle', 'style', 'font', 'size', 'scifiColor'],

        normalize(config) {
            return {
                ...config,
                text: String(config.text),
                subtitle: String(config.subtitle),
                style: config.style === 'scifi' ? 'scifi' : 'fade',
                font: String(config.font),
                size: String(config.size)
            };
        },

        render(config) {
            const scifi = config.style === 'scifi';
            const text = config.text || DEFAULTS.text;
            const subtitle = config.subtitle || DEFAULTS.subtitle;
            const color = /^#[0-9a-f]{6}$/i.test(config.scifiColor) ? config.scifiColor : DEFAULTS.scifiColor;

            root.classList.toggle('is-scifi', scifi);
            $('#previewBox').hidden = scifi;
            $('#scifi').hidden = !scifi;
            root.style.setProperty('--scifi-primary', color);
            root.style.setProperty('--scifi-rgb', [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)).join(', '));
            root.style.setProperty('--outline-char', outline(8));
            root.style.setProperty('--outline-subtitle', outline(4));
            if (config.font.trim()) root.style.setProperty('--custom-font', NkTool.fontFamily(config.font, FONTS[config.style]));
            else root.style.removeProperty('--custom-font');
            $(scifi ? '.scifi-content' : '.wrapper').style.transform = scaleOf(config.size);

            const key = JSON.stringify([config.style, text, subtitle]);
            if (key === shown) return;
            shown = key;
            clearTimeout(timer);
            if (scifi) showScifi({ text, subtitle });
            else playFade({ text, subtitle });
        },

        form: (f) => [
            f.section('文字',
                f.text('text', '主要文字', { placeholder: DEFAULTS.text }),
                f.text('subtitle', '副標文字', { placeholder: DEFAULTS.subtitle })),
            f.section('外觀',
                f.tabs('style', '樣式', [
                    { value: 'fade', label: '逐字淡入' },
                    { value: 'scifi', label: '復古終端機' }
                ]),
                f.color('scifiColor', '主題顏色', {
                    when: (v) => v.style === 'scifi',
                    hint: '格式是 #RRGGBB。離開時間從畫面載入時算起，要重新計時就按 OBS 網址旁邊的重新整理。'
                }),
                f.grid(
                    f.font('font', '字體', { placeholder: '樣式預設字體' }),
                    f.size('size', '大小', { hint: '100% 是原本的大小。' })))
        ]
    });
})();
