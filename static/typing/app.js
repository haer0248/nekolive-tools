(function () {
    'use strict';

    const DEFAULTS = {
        text: '預設文字。[BR]第二行[BR]更多行',
        font: "'Noto Sans TC', sans-serif",
        size: '60',
        color: '#FFFFFF',
        sec: '1'
    };
    const STEP_MS = 60;
    const PAUSE_BETWEEN_LINES_MS = 1000;

    let typingTimer = 0;
    let blinking = false;
    let shown = '';

    function blink() {
        if (blinking) return;
        blinking = true;
        const cursor = document.getElementById('console');
        setInterval(() => cursor.classList.toggle('hidden'), 400);
    }

    function type(lines, holdMs) {
        clearTimeout(typingTimer);
        const target = document.getElementById('text');
        let index = 0;
        let count = 0;
        let direction = 1;

        (function step() {
            const letters = Array.from(lines[index]);
            count += direction;
            target.textContent = letters.slice(0, count).join('');
            let wait = STEP_MS;
            if (direction > 0 && count >= letters.length) {
                direction = -1;
                count = letters.length;
                wait += holdMs;
            } else if (direction < 0 && count <= 0) {
                direction = 1;
                count = 0;
                index = (index + 1) % lines.length;
                wait += PAUSE_BETWEEN_LINES_MS;
            }
            typingTimer = setTimeout(step, wait);
        })();
    }

    NkTool.start({
        widgetId: 'obs-typing-marquee',
        defaults: DEFAULTS,
        paramKeys: ['text', 'font', 'size', 'color', 'sec'],
        preview: { width: 1280, height: 360 },

        normalize(config) {
            const text = String(config.text || DEFAULTS.text).replace(/%5BBR%5D/g, '[BR]');
            return { ...config, text, size: String(config.size), sec: String(config.sec) };
        },

        render(config) {
            document.body.style.color = NkTool.color(config.color, DEFAULTS.color);
            document.body.style.fontSize = NkTool.fontSize(config.size, '60px');
            document.body.style.fontFamily = NkTool.fontFamily(config.font);
            blink();

            const key = JSON.stringify([config.text, config.sec]);
            if (key === shown) return;
            shown = key;
            type(config.text.split('[BR]'), NkTool.number(config.sec, 1, 0, 3600) * 1000);
        },

        form: (f) => [
            f.section('文字', f.lines('text', { hint: '從上到下輪流顯示，最後一行打完會回到第一行。' })),
            f.section('外觀',
                f.grid(f.font('font'), f.size('size')),
                f.grid(f.color('color', '文字顏色'), f.number('sec', '打完後停留', { min: 0, max: 3600, unit: '秒' })))
        ]
    });
})();
