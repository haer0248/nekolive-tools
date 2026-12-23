(function () {
    'use strict';

    const DEFAULTS = {
        position: 'top',
        font: "'Noto Sans TC', sans-serif",
        timerEnable: '1',
        size: '120%',
        transparent: 'false',
        text: '預設文字。[BR]第二行[BR]更多行',
        font_color: '#000000',
        color: '#FD783A',
        color_end: '#FF9797',
        angle: '270',
        direction: 'left',
        scrollamount: '6'
    };
    const PX_PER_AMOUNT = 1000 / 85;
    const MAX_AMOUNT = 100;
    const MAX_FRAME_SECONDS = 0.1;

    let direction = 'left';
    let speed = 0;
    let shown = '';
    let clockTimer = 0;
    let offset = null;
    let lastFrame = 0;

    function sizeOf(raw) {
        const m = /^(\d+(?:\.\d+)?)(px|em|rem|%)$/.exec(String(raw).trim());
        if (!m) return DEFAULTS.size;
        return m[2] === 'em' ? parseFloat(m[1]) * 100 + '%' : m[0];
    }

    function angleOf(raw) {
        const angle = parseInt(raw, 10);
        return angle >= 0 && angle <= 360 ? String(angle) : DEFAULTS.angle;
    }

    function amountOf(raw) {
        const amount = parseFloat(raw);
        return amount > 0 && amount <= MAX_AMOUNT ? String(amount) : DEFAULTS.scrollamount;
    }

    function tick() {
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const text = `🕒 ${pad(now.getHours())}:${pad(now.getMinutes())}`;
        const node = document.getElementById('time');
        if (node.textContent !== text) node.textContent = text;
    }

    function scroll(now) {
        const track = document.getElementById('track');
        const boxWidth = document.getElementById('messages').clientWidth;
        const textWidth = track.offsetWidth;
        const step = speed * Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS);
        lastFrame = now;

        if (offset === null) offset = direction === 'right' ? -textWidth : boxWidth;
        else if (direction === 'right') offset = offset + step > boxWidth ? -textWidth : offset + step;
        else offset = offset - step < -textWidth ? boxWidth : offset - step;

        track.style.transform = `translateX(${offset}px)`;
        requestAnimationFrame(scroll);
    }

    function speedField(form) {
        const { el } = window.NekoUI;
        const min = 10;
        const max = Math.floor(MAX_AMOUNT * PX_PER_AMOUNT);
        const node = el('input', { type: 'number', class: 'form-input', id: 'scrollSpeed', min, max });
        const save = (value) => form.set('scrollamount', String(Math.round(value / PX_PER_AMOUNT * 1000) / 1000));
        const current = () => Math.round(form.values.scrollamount * PX_PER_AMOUNT);

        form.bind(() => { if (document.activeElement !== node) node.value = current(); });
        node.addEventListener('input', () => {
            if (node.valueAsNumber >= min && node.valueAsNumber <= max) save(node.valueAsNumber);
        });
        node.addEventListener('change', () => {
            const value = Math.min(max, Math.max(min, Number.isFinite(node.valueAsNumber) ? node.valueAsNumber : current()));
            node.value = value;
            if (value !== current()) save(value);
        });
        return form.field('捲動速度（像素/秒）', node, { id: 'scrollSpeed' });
    }

    NkTool.start({
        widgetId: 'obs-marquee',
        defaults: DEFAULTS,
        paramKeys: Object.keys(DEFAULTS),
        preview: { width: 960, height: 240 },

        normalize(config) {
            return {
                ...config,
                position: config.position === 'bottom' ? 'bottom' : 'top',
                direction: config.direction === 'right' ? 'right' : 'left',
                timerEnable: String(config.timerEnable) === '0' ? '0' : '1',
                transparent: String(config.transparent) === 'true' ? 'true' : 'false',
                text: String(config.text || DEFAULTS.text).replace(/%5BBR%5D/gi, '[BR]'),
                size: sizeOf(config.size),
                angle: angleOf(config.angle),
                scrollamount: amountOf(config.scrollamount)
            };
        },

        render(config) {
            const clear = config.transparent === 'true';
            const from = clear ? 'transparent' : NkTool.color(config.color, DEFAULTS.color);
            const to = clear ? 'transparent' : NkTool.color(config.color_end, DEFAULTS.color_end);
            const bottom = config.position === 'bottom';
            const withClock = config.timerEnable !== '0';

            Object.assign(document.getElementById('main-box').style, {
                top: bottom ? '' : '0',
                bottom: bottom ? '0' : '',
                backgroundImage: `linear-gradient(${config.angle}deg, ${from} 0%, ${to} 100%)`,
                color: NkTool.color(config.font_color, DEFAULTS.font_color),
                fontSize: config.size,
                fontFamily: NkTool.fontFamily(config.font)
            });

            document.getElementById('time').style.display = withClock ? 'block' : 'none';
            clearInterval(clockTimer);
            if (withClock) {
                tick();
                clockTimer = setInterval(tick, 1000);
            }

            direction = config.direction;
            speed = config.scrollamount * PX_PER_AMOUNT;
            if (config.text !== shown) {
                shown = config.text;
                document.getElementById('track').replaceChildren(...config.text.split('[BR]').map((line) => {
                    const node = document.createElement('span');
                    node.textContent = line;
                    return node;
                }));
            }
            if (!lastFrame) {
                lastFrame = performance.now();
                requestAnimationFrame(scroll);
            }
        },

        form: (f) => {
            f.bind((values) => { if (/^[\d.]+$/.test(values.size)) values.size += 'px'; });
            return [
                f.section('文字', f.lines('text', { hint: '所有文字會排成一長條，一起捲過畫面。' })),
                f.section('位置與捲動',
                    f.grid(
                        f.tabs('position', '位置', [
                            { value: 'top', label: '畫面頂部' },
                            { value: 'bottom', label: '畫面底部' }
                        ]),
                        f.tabs('direction', '捲動方向', [
                            { value: 'left', label: '由右至左' },
                            { value: 'right', label: '由左至右' }
                        ]),
                        speedField(f)),
                    f.toggle('timerEnable', '在左邊顯示時間', { on: '1', off: '0' })),
                f.section('文字樣式',
                    f.grid(f.font('font'), f.size('size'), f.color('font_color', '文字顏色'))),
                f.section('背景',
                    f.toggle('transparent', '透明背景', { on: 'true', off: 'false' }),
                    f.field(null, f.grid(f.color('color', '漸層起始色'), f.color('color_end', '漸層結束色')), { when: (v) => v.transparent !== 'true' }),
                    f.tabs('angle', '漸層方向', [
                        { value: '270', label: '左' },
                        { value: '90', label: '右' },
                        { value: '180', label: '下' },
                        { value: '0', label: '上' }
                    ], { when: (v) => v.transparent !== 'true' }),
                    f.number('angle', '漸層角度', { min: 0, max: 360, unit: '度', hint: '從起始色往結束色的方向，也可以直接填角度。', when: (v) => v.transparent !== 'true' }))
            ];
        }
    });
})();
