(function () {
    'use strict';

    const DEFAULTS = {
        text: '歡迎來到直播間！[BR]記得按下追隨與訂閱[BR]感謝大家的支持',
        position: 'bottom',
        font: "'Noto Sans TC', sans-serif",
        size: '200%',
        font_color: '#000000',
        outline_color: '#ffffff',
        outline_size: '3',
        direction: 'up',
        align: 'center',
        interval: '4',
        speed: '0.6',
        loop: '1',
        wrap: 'false',
        marquee: 'false',
        marquee_speed: '150',
        marquee_pause: '1'
    };
    const ALIGNS = ['left', 'center', 'right'];
    const END_MARGIN_MS = 500;

    let ticker = null;
    let playing = '';

    function sizeOf(raw) {
        const text = String(raw).trim();
        const em = /^(\d*\.?\d+)em$/i.exec(text);
        if (em) return parseFloat(em[1]) * 100 + '%';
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

    class Ticker {
        constructor(options) {
            this.options = options;
            this.index = 0;
            this.timers = new Set();
            this.moving = false;
            this.stopped = false;
            this.viewport = document.getElementById('tickerViewport');
            const old = document.getElementById('tickerTrack');
            this.track = old.cloneNode(false);
            this.track.removeAttribute('style');
            this.line = this.makeLine(options.messages[0]);
            this.track.append(this.line);
            old.replaceWith(this.track);
            this.measure();
            requestAnimationFrame(() => {
                if (this.stopped) return;
                this.measure();
                this.schedule();
            });
        }

        stop() {
            this.stopped = true;
            this.timers.forEach(clearTimeout);
        }

        after(ms, run) {
            const timer = setTimeout(() => {
                this.timers.delete(timer);
                run();
            }, ms);
            this.timers.add(timer);
            return timer;
        }

        makeLine(message) {
            const line = document.createElement('div');
            const text = document.createElement('span');
            line.className = 'ticker-line';
            line.dataset.wrap = String(this.options.wrap);
            line.dataset.marquee = String(this.options.marquee);
            text.className = 'ticker-text';
            text.textContent = message;
            line.append(text);
            return line;
        }

        measure() {
            if (this.moving) return;
            const height = this.line.getBoundingClientRect().height;
            if (height > 0) this.viewport.style.height = height + 'px';
        }

        overflow() {
            const text = this.line.firstChild;
            return this.options.marquee ? text.getBoundingClientRect().width - this.line.getBoundingClientRect().width : 0;
        }

        refit() {
            this.measure();
            if (this.waiting && this.overflow() > 1) {
                clearTimeout(this.waiting.timer);
                this.schedule();
            }
        }

        schedule() {
            this.waiting = null;
            if (this.overflow() > 1) {
                this.runMarquee();
                return;
            }
            const timer = this.options.messages.length > 1 ? this.after(this.options.interval * 1000, () => this.advance()) : 0;
            this.waiting = { timer };
        }

        animate(node, transition, transform, seconds, done) {
            let finished = false;
            const finish = () => {
                if (finished || this.stopped) return;
                finished = true;
                node.removeEventListener('transitionend', onEnd);
                clearTimeout(fallback);
                done();
            };
            const onEnd = (e) => {
                if (e.target === node && e.propertyName === 'transform') finish();
            };
            void node.offsetWidth;
            node.addEventListener('transitionend', onEnd);
            node.style.transition = transition;
            node.style.transform = transform;
            const fallback = this.after(seconds * 1000 + END_MARGIN_MS, finish);
        }

        runMarquee() {
            const { interval, marqueeSpeed, marqueePause, messages, loop } = this.options;
            const text = this.line.firstChild;
            this.line.dataset.scrolling = 'true';
            text.style.transition = 'none';
            text.style.transform = 'translateX(0)';
            this.after(interval * 1000, () => {
                const distance = Math.max(0, this.overflow());
                const seconds = Math.max(0.5, distance / marqueeSpeed);
                this.animate(text, `transform ${seconds.toFixed(3)}s linear`, `translateX(-${distance}px)`, seconds, () => {
                    if (messages.length > 1) this.after(marqueePause * 1000, () => this.advance());
                    else if (loop) this.after(marqueePause * 1000, () => this.runMarquee());
                });
            });
        }

        advance() {
            const { messages, loop, speed, up } = this.options;
            this.waiting = null;
            if (this.index + 1 >= messages.length && !loop) return;
            this.index = (this.index + 1) % messages.length;

            const next = this.makeLine(messages[this.index]);
            const spacer = document.createElement('div');
            spacer.style.flex = '0 0 auto';
            if (up) this.track.append(spacer, next);
            else this.track.prepend(next, spacer);

            const oldHeight = this.line.getBoundingClientRect().height;
            const newHeight = next.getBoundingClientRect().height || oldHeight;
            const height = Math.max(oldHeight, newHeight);
            const bottom = document.getElementById('mainBox').dataset.position === 'bottom';
            const oldTop = bottom ? height - oldHeight : 0;
            const gap = height - (up === bottom ? newHeight : oldHeight);
            const from = up ? oldTop : oldTop - newHeight - gap;

            this.moving = true;
            spacer.style.height = gap + 'px';
            this.viewport.style.height = height + 'px';
            this.track.style.transition = 'none';
            this.track.style.transform = `translateY(${from}px)`;
            this.animate(this.track, `transform ${speed}s ease-in-out`, `translateY(${up ? from - height : from + height}px)`, speed, () => {
                this.track.style.transition = 'none';
                this.track.style.transform = 'translateY(0)';
                this.track.replaceChildren(next);
                this.line = next;
                this.moving = false;
                this.measure();
                this.schedule();
            });
        }
    }

    function refit() {
        if (ticker) ticker.refit();
    }

    window.addEventListener('resize', refit);
    document.fonts.addEventListener('loadingdone', refit);

    NkTool.start({
        widgetId: 'scroll-text',
        defaults: DEFAULTS,
        paramKeys: Object.keys(DEFAULTS),
        preview: { width: 960, height: 240 },

        normalize(config) {
            const out = { ...config };
            for (const key of Object.keys(DEFAULTS)) out[key] = String(out[key]);
            out.text = out.text.replace(/%5BBR%5D/gi, '[BR]');
            out.position = out.position === 'bottom' ? 'bottom' : 'top';
            out.direction = out.direction === 'down' ? 'down' : 'up';
            out.align = ALIGNS.includes(out.align) ? out.align : 'center';
            out.loop = out.loop === '0' ? '0' : '1';
            out.wrap = out.wrap === 'true' ? 'true' : 'false';
            out.marquee = out.marquee === 'true' && out.wrap === 'false' ? 'true' : 'false';
            out.size = sizeOf(out.size);
            return out;
        },

        render(config) {
            const root = document.documentElement.style;
            const box = document.getElementById('mainBox');
            root.setProperty('--st-color', NkTool.color(config.font_color, DEFAULTS.font_color));
            root.setProperty('--st-font', NkTool.fontFamily(config.font));
            root.setProperty('--st-size', config.size);
            root.setProperty('--st-outline', outline(NkTool.number(config.outline_size, 0, 0, 50), NkTool.color(config.outline_color, DEFAULTS.outline_color)));
            box.dataset.position = config.position;
            box.dataset.align = config.align;

            const messages = config.text.split('[BR]').filter((m) => m.trim());
            const options = {
                messages: messages.length ? messages : [''],
                up: config.direction === 'up',
                interval: NkTool.number(parseFloat(config.interval) || DEFAULTS.interval, 4, 1, 3600),
                speed: NkTool.number(parseFloat(config.speed) || DEFAULTS.speed, 0.6, 0.1, 60),
                loop: config.loop !== '0',
                wrap: config.wrap === 'true',
                marquee: config.marquee === 'true',
                marqueeSpeed: NkTool.number(config.marquee_speed, 150, 20, 5000),
                marqueePause: NkTool.number(config.marquee_pause, 1, 0, 3600)
            };
            const key = JSON.stringify(options);
            if (key === playing) {
                refit();
                return;
            }
            playing = key;
            if (ticker) ticker.stop();
            ticker = new Ticker(options);
        },

        form: (f) => {
            f.bind((values) => { if (/^[\d.]+$/.test(values.size)) values.size += 'px'; });
            const overflow = (values) => (values.wrap === 'true' ? 'wrap' : values.marquee === 'true' ? 'marquee' : 'cut');
            const buttons = [['cut', '省略'], ['wrap', '換行'], ['marquee', '橫向捲動']].map(([mode, label]) => {
                const node = window.NekoUI.el('button', {
                    type: 'button',
                    class: 'page-tab',
                    onclick: () => f.patch({ wrap: String(mode === 'wrap'), marquee: String(mode === 'marquee') })
                }, label);
                f.bind((values) => node.setAttribute('aria-pressed', String(overflow(values) === mode)));
                return node;
            });
            return [
                f.section('文字', f.lines('text', { addLabel: '新增一則', hint: '從上到下輪流顯示，空白的會跳過。' })),
                f.section('播放方式',
                    f.grid(
                        f.tabs('position', '位置', [
                            { value: 'bottom', label: '畫面底部' },
                            { value: 'top', label: '畫面頂部' }
                        ]),
                        f.tabs('direction', '換下一則的方向', [
                            { value: 'up', label: '往上' },
                            { value: 'down', label: '往下' }
                        ]),
                        f.tabs('align', '文字對齊', [
                            { value: 'left', label: '靠左' },
                            { value: 'center', label: '置中' },
                            { value: 'right', label: '靠右' }
                        ])),
                    f.grid(
                        f.number('interval', '每則停留時間', { min: 1, max: 3600, step: 0.5, unit: '秒' }),
                        f.number('speed', '換下一則的動畫時間', { min: 0.1, max: 60, step: 0.1, unit: '秒' })),
                    f.toggle('loop', '播完從第一則重來', { on: '1', off: '0' })),
                f.section('文字太長時',
                    f.field('顯示方式', window.NekoUI.el('div', { class: 'page-tabs', role: 'group', 'aria-label': '顯示方式' }, buttons)),
                    f.field(null, f.grid(
                        f.number('marquee_speed', '捲動速度', { min: 20, max: 5000, step: 10, unit: '像素/秒' }),
                        f.number('marquee_pause', '捲完後停留', { min: 0, max: 3600, step: 0.5, unit: '秒' })), {
                        when: (v) => overflow(v) === 'marquee',
                        hint: '先停留「每則停留時間」，再捲到文字結尾。放得下的文字不會捲動。'
                    })),
                f.section('文字樣式',
                    f.grid(f.font('font'), f.size('size'), f.color('font_color', '文字顏色')),
                    f.grid(f.color('outline_color', '外框顏色'), f.number('outline_size', '外框粗細', { min: 0, max: 50, step: 0.5, unit: 'px' })))
            ];
        }
    });
})();
