(function () {
    'use strict';

    const DEFAULTS = {
        mode: 'text',
        text: '在這裡輸入文字\n可以換行',
        html: '<b>Hello</b> <span style="color:#4f8cff">World</span>',
        webImages: true,
        font: "'Noto Sans TC', sans-serif",
        size: '60',
        color: '#ffffff',
        bold: false,
        italic: false,
        underline: false,
        align: 'left',
        blockAlign: 'left',
        lineHeight: 1.3,
        letterSpacing: 0,
        outlineEnabled: true,
        outlineColor: '#000000',
        outlineSize: 3,
        bgEnabled: false,
        bgColor: '#000000',
        bgOpacity: 60,
        shadowEnabled: false,
        shadowColor: '#000000',
        shadowBlur: 6,
        shadowOffsetX: 2,
        shadowOffsetY: 2
    };
    const RANGES = {
        lineHeight: [0.8, 2.5],
        letterSpacing: [-5, 30],
        outlineSize: [0, 10],
        bgOpacity: [0, 100],
        shadowBlur: [0, 200],
        shadowOffsetX: [-500, 500],
        shadowOffsetY: [-500, 500]
    };
    const SIDES = ['left', 'center', 'right'];
    const POSITIONS = [
        { value: 'left', label: '靠左' },
        { value: 'center', label: '置中' },
        { value: 'right', label: '靠右' }
    ];
    const OUTLINE_POINTS = 16;
    // 不允許網路圖片時，樣式和字型也只能用 Google Fonts，不然 @import 一樣會連到別的網站。
    const frameCsp = (web) => {
        const media = `'self' data: blob:${web ? ' https:' : ''}`;
        return `default-src 'none'; style-src 'self' 'unsafe-inline' ${web ? 'https:' : 'https://fonts.googleapis.com'}; font-src 'self' data: ${web ? 'https:' : 'https://fonts.gstatic.com'}; img-src ${media}; media-src ${media}; base-uri 'none'; form-action 'none'`;
    };

    let frame = null;
    // iframe 裡的元素要在放進自訂 HTML 之前先找好，<img name="getElementById"> 會蓋掉 document 的方法。
    let parts = null;
    let latest = null;

    function normalize(config) {
        const out = { ...config };
        for (const [key, fallback] of Object.entries(DEFAULTS)) {
            if (typeof fallback === 'boolean') out[key] = config[key] === true || config[key] === 'true';
            else if (typeof fallback === 'number') out[key] = NkTool.number(config[key], fallback, ...RANGES[key]);
            else out[key] = String(config[key]);
        }
        out.mode = out.mode === 'html' ? 'html' : 'text';
        for (const key of ['align', 'blockAlign']) if (!SIDES.includes(out[key])) out[key] = 'left';
        return out;
    }

    function withOpacity(color, percent) {
        const probe = document.createElement('canvas').getContext('2d');
        probe.fillStyle = NkTool.color(color, DEFAULTS.bgColor);
        const hex = /^#[0-9a-f]{6}$/.test(probe.fillStyle) ? probe.fillStyle : DEFAULTS.bgColor;
        return `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${percent / 100})`;
    }

    function shadows(config) {
        const list = [];
        if (config.outlineEnabled && config.outlineSize) {
            const color = NkTool.color(config.outlineColor, DEFAULTS.outlineColor);
            for (let i = 0; i < OUTLINE_POINTS; i++) {
                const angle = (i / OUTLINE_POINTS) * Math.PI * 2;
                list.push(`${color} ${(Math.cos(angle) * config.outlineSize).toFixed(2)}px ${(Math.sin(angle) * config.outlineSize).toFixed(2)}px 0px`);
            }
        }
        if (config.shadowEnabled) {
            list.push(`${NkTool.color(config.shadowColor, DEFAULTS.shadowColor)} ${config.shadowOffsetX}px ${config.shadowOffsetY}px ${config.shadowBlur}px`);
        }
        return list.join(', ') || 'none';
    }

    function applyStyle(wrap, config) {
        wrap.dataset.block = config.blockAlign;
        Object.assign(wrap.style, {
            textAlign: config.align,
            fontFamily: NkTool.fontFamily(config.font),
            fontSize: NkTool.fontSize(config.size, '60px'),
            color: NkTool.color(config.color, DEFAULTS.color),
            fontWeight: config.bold ? '700' : '400',
            fontStyle: config.italic ? 'italic' : 'normal',
            textDecoration: config.underline ? 'underline' : 'none',
            lineHeight: String(config.lineHeight),
            letterSpacing: config.letterSpacing + 'px',
            textShadow: shadows(config)
        });
        wrap.style.setProperty('--bg', config.bgEnabled ? withOpacity(config.bgColor, config.bgOpacity) : 'transparent');
        wrap.style.setProperty('--pad', config.bgEnabled ? '0.15em 0.3em' : '0');
    }

    function copyCustomCss() {
        if (!parts) return;
        const own = document.getElementById('toolStyle');
        const css = [...document.head.querySelectorAll('style')].filter((node) => node !== own).map((node) => node.textContent).join('\n');
        if (parts.css.textContent !== css) parts.css.textContent = css;
    }

    function paintFrame() {
        if (!parts || !latest) return;
        applyStyle(parts.wrap, latest);
        if (frame.shownHtml === latest.html) return;
        frame.shownHtml = latest.html;
        if (frame.webImages) {
            parts.content.innerHTML = latest.html;
            return;
        }
        // 圖片由 CSP 擋住，但 preconnect 這類標籤不受 CSP 管，一樣會連到別的網站。
        const template = document.createElement('template');
        template.innerHTML = latest.html;
        for (const node of template.content.querySelectorAll('link, meta, base, iframe, object, embed')) node.remove();
        parts.content.replaceChildren(template.content);
    }

    function createFrame(webImages) {
        if (frame) frame.remove();
        parts = null;
        const fonts = document.querySelector('link[href^="https://fonts.googleapis.com/"]').outerHTML;
        const own = document.createElement('iframe');
        frame = own;
        frame.webImages = webImages;
        frame.className = 'html-frame';
        frame.title = '自訂 HTML';
        frame.setAttribute('sandbox', 'allow-same-origin');
        frame.srcdoc = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${frameCsp(webImages)}">${fonts}`
            + `<style>html, body { margin: 0; padding: 0; overflow: hidden; background: transparent; }${document.getElementById('toolStyle').textContent}</style><style id="customCss"></style></head>`
            + '<body><div id="output"><div id="wrap"><div id="content"></div></div></div></body></html>';
        frame.addEventListener('load', () => {
            const page = own.contentDocument;
            if (own !== frame || !page || !page.getElementById('customCss')) return;
            parts = { wrap: page.getElementById('wrap'), content: page.getElementById('content'), css: page.getElementById('customCss') };
            copyCustomCss();
            paintFrame();
        }, { once: true });
        document.getElementById('output').append(frame);
    }

    new MutationObserver(copyCustomCss).observe(document.head, { childList: true });

    NkTool.start({
        widgetId: 'custom-text',
        defaults: DEFAULTS,
        preview: { width: 1280, height: 720 },
        normalize,
        // 別人給的設定先不載入網路圖片，不然畫面會連到對方指定的網站。
        onImport: { webImages: false },

        render(config) {
            const html = config.mode === 'html';
            const wrap = document.getElementById('wrap');
            latest = config;
            wrap.hidden = html;
            if (html && (!frame || frame.webImages !== config.webImages)) createFrame(config.webImages);
            if (frame) frame.hidden = !html;
            if (html) {
                paintFrame();
                return;
            }
            applyStyle(wrap, config);
            const content = document.getElementById('content');
            if (content.textContent !== config.text) content.textContent = config.text;
        },

        form: (f) => [
            f.section('內容',
                f.tabs('mode', '類型', [
                    { value: 'text', label: '純文字' },
                    { value: 'html', label: '自訂 HTML' }
                ]),
                f.textarea('text', '文字', { rows: 4, when: (v) => v.mode === 'text' }),
                f.textarea('html', 'HTML', { rows: 8, maxlength: 100000, when: (v) => v.mode === 'html', hint: '可以用標籤、行內樣式、<style> 和 SVG，程式碼（JavaScript）不會執行。' }),
                f.toggle('webImages', '顯示網路上的圖片', { when: (v) => v.mode === 'html', hint: 'https:// 開頭的圖片和影片。匯入別人的設定後會先關掉，確認內容沒有問題再打開。' })),
            f.section('文字樣式',
                f.grid(f.color('color', '文字顏色'), f.font('font')),
                f.grid(f.size('size'), f.range('lineHeight', '行高', { min: 0.8, max: 2.5, step: 0.1 }), f.range('letterSpacing', '字距', { min: -5, max: 30, unit: 'px' })),
                f.grid(f.toggle('bold', '粗體'), f.toggle('italic', '斜體'), f.toggle('underline', '底線')),
                f.grid(
                    f.tabs('align', '每行文字對齊', POSITIONS),
                    f.tabs('blockAlign', '整塊文字的位置', POSITIONS))),
            f.section('外框',
                f.toggle('outlineEnabled', '顯示外框'),
                f.color('outlineColor', '外框顏色', { when: (v) => v.outlineEnabled }),
                f.range('outlineSize', '外框粗細', { min: 0, max: 10, unit: 'px', when: (v) => v.outlineEnabled })),
            f.section('背景',
                f.toggle('bgEnabled', '顯示背景'),
                f.color('bgColor', '背景顏色', { when: (v) => v.bgEnabled }),
                f.range('bgOpacity', '背景不透明度', { min: 0, max: 100, step: 5, unit: '%', when: (v) => v.bgEnabled })),
            f.section('陰影',
                f.toggle('shadowEnabled', '顯示陰影'),
                f.color('shadowColor', '陰影顏色', { when: (v) => v.shadowEnabled }),
                f.field(null, f.grid(
                    f.number('shadowOffsetX', '水平位移', { min: -500, max: 500, unit: 'px' }),
                    f.number('shadowOffsetY', '垂直位移', { min: -500, max: 500, unit: 'px' }),
                    f.number('shadowBlur', '模糊', { min: 0, max: 200, unit: 'px' })), { when: (v) => v.shadowEnabled }))
        ]
    });
})();
