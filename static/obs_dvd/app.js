(function () {
    'use strict';

    const DEFAULTS = {
        text: '吃晚餐',
        fontColor: '#ffffff',
        fontSize: '5rem',
        outlineColor: '#000000',
        outlineSize: '3',
        speed: '300',
        opacity: '90',
        font: "'Noto Sans TC', sans-serif",
        randomAngle: 'false',
        cornerBounceFx: 'false',
        boxPadding: 'false'
    };
    const CORNER_HIT_CHANCE = 0.18;
    const MAX_FRAME_SECONDS = 0.1;

    let config = DEFAULTS;
    let lastFrame = 0;
    let x = 0;
    let y = 0;
    let dirX = 1;
    let dirY = 1;
    let ratio = null;
    let cornerStep = 0;

    function sizeOf(raw) {
        const text = String(raw).trim();
        const em = /^(\d*\.?\d+)em$/i.exec(text);
        if (em) return parseFloat(em[1]) * 100 + '%';
        if (!text) return DEFAULTS.fontSize;
        return CSS.supports('font-size', text) ? text : '100%';
    }

    function outline(size, color) {
        if (!size) return 'none';
        const list = [];
        for (let angle = 0; angle < 2 * Math.PI; angle += 1 / Math.max(size, 2)) {
            list.push(`${color} ${(Math.cos(angle) * size).toFixed(3)}px ${(Math.sin(angle) * size).toFixed(3)}px`);
        }
        return list.join(', ');
    }

    function nextAngle() {
        if (config.randomAngle !== 'true') return null;
        const slower = 0.5 + Math.random() * 0.5;
        return Math.random() < 0.5 ? [1, slower] : [slower, 1];
    }

    function aim(distanceX, distanceY) {
        const longest = Math.max(distanceX, distanceY) || 1;
        return [distanceX / longest, distanceY / longest];
    }

    function bounce(hitX, hitY, maxX, maxY) {
        if (cornerStep) {
            cornerStep = hitX && hitY && cornerStep === 1 ? 2 : 0;
            ratio = cornerStep ? aim(maxX, maxY) : nextAngle();
            return;
        }
        const distanceX = dirX > 0 ? maxX - x : x;
        const distanceY = dirY > 0 ? maxY - y : y;
        if (config.cornerBounceFx === 'true' && distanceX > 0 && distanceY > 0 && Math.random() < CORNER_HIT_CHANCE) {
            ratio = aim(distanceX, distanceY);
            cornerStep = 1;
        } else ratio = nextAngle();
    }

    function move(now) {
        const box = document.getElementById('box');
        const maxX = Math.max(innerWidth - box.offsetWidth, 0);
        const maxY = Math.max(innerHeight - box.offsetHeight, 0);
        const step = NkTool.number(config.speed, 300, 0, 10000) * Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);
        const [ratioX, ratioY] = ratio || [maxX / innerWidth, maxY / innerHeight];
        const slack = cornerStep ? 1 : 0;
        lastFrame = now;

        x += dirX * step * ratioX;
        y += dirY * step * ratioY;
        const hitX = maxX > 0 && (dirX > 0 ? x >= maxX - slack : x <= slack);
        const hitY = maxY > 0 && (dirY > 0 ? y >= maxY - slack : y <= slack);
        x = Math.min(maxX, Math.max(0, x));
        y = Math.min(maxY, Math.max(0, y));
        if (step > 0 && (hitX || hitY)) {
            if (hitX) {
                x = dirX > 0 ? maxX : 0;
                dirX = -dirX;
            }
            if (hitY) {
                y = dirY > 0 ? maxY : 0;
                dirY = -dirY;
            }
            bounce(hitX, hitY, maxX, maxY);
        }
        box.style.transform = `translate(${x}px, ${y}px)`;
        requestAnimationFrame(move);
    }

    NkTool.start({
        widgetId: 'obs-dvd',
        defaults: DEFAULTS,
        paramKeys: Object.keys(DEFAULTS),

        normalize(values) {
            const out = { ...values };
            for (const key of Object.keys(DEFAULTS)) out[key] = String(out[key]);
            for (const key of ['randomAngle', 'cornerBounceFx', 'boxPadding']) out[key] = out[key] === 'true' ? 'true' : 'false';
            out.fontSize = sizeOf(out.fontSize);
            return out;
        },

        render(next) {
            const angleChanged = next.randomAngle !== config.randomAngle || next.cornerBounceFx !== config.cornerBounceFx;
            config = next;
            if (angleChanged || !lastFrame) {
                ratio = nextAngle();
                cornerStep = 0;
            }

            const root = document.documentElement.style;
            const text = document.getElementById('text');
            if (text.innerText !== config.text) text.innerText = config.text;
            text.toggleAttribute('data-padded', config.boxPadding === 'true');
            text.style.textShadow = outline(NkTool.number(config.outlineSize, 0, 0, 50), NkTool.color(config.outlineColor, DEFAULTS.outlineColor));
            root.setProperty('--font-color', NkTool.color(config.fontColor, DEFAULTS.fontColor));
            root.setProperty('--font-family', NkTool.fontFamily(config.font));
            root.setProperty('--font-size', config.fontSize);
            root.setProperty('--opacity', NkTool.number(config.opacity, 90, 0, 100) / 100);

            if (!lastFrame) {
                lastFrame = performance.now();
                requestAnimationFrame(move);
            }
        },

        form: (f) => {
            f.bind((values) => { if (/^[\d.]+$/.test(values.fontSize)) values.fontSize += 'px'; });
            const onOff = { on: 'true', off: 'false' };
            return [
                f.section('文字',
                    f.text('text', '顯示文字', { placeholder: '吃晚餐' }),
                    f.grid(f.font('font'), f.size('fontSize'), f.color('fontColor', '文字顏色'))),
                f.section('外框與背景',
                    f.grid(f.color('outlineColor', '外框顏色'), f.number('outlineSize', '外框粗細', { min: 0, max: 50, step: 0.5, unit: 'px' })),
                    f.range('opacity', '背景不透明度', { min: 0, max: 100, unit: '%' }),
                    f.toggle('boxPadding', '背景四周留空間', { ...onOff, hint: '開啟後文字固定排成一行。' })),
                f.section('移動',
                    f.range('speed', '移動速度', { min: 0, max: 1000, hint: '設成 0 就停在原地。' }),
                    f.toggle('randomAngle', '每次反彈換一個角度', onOff),
                    f.toggle('cornerBounceFx', '偶爾撞進角落', onOff))
            ];
        }
    });
})();
