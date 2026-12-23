// 畫面的樣式與倒數邏輯，網頁版和離線版內容相同（static/newyear-countdown/ 和 server/tools/newyear-countdown/public/），改一邊要一起改另一邊。
(function (global) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const SVG_TAGS = new Set(['svg', 'path', 'circle', 'ellipse', 'rect', 'g', 'defs', 'filter', 'feGaussianBlur']);
    const STYLES = new Map([
        ['night', { w: 1280, h: 720, fireworks: true, view: viewNight, accent: '#ffe2a0', text: '#ffffff', bg: '#1c1f4f' }],
        ['lights', { w: 1280, h: 720, fireworks: true, view: viewLights, accent: '#ffd98a', text: '#fff4e0', bg: '#131d3d' }],
        ['card', { w: 720, h: 720, fireworks: true, front: true, view: viewCard, accent: '#e9c46a', text: '#f7ecd2', bg: '#141b33' }],
        ['bar', { w: 580, h: 124, fireworks: false, view: viewBar, accent: '#ffd98a', text: '#ffffff', bg: '#0d1022' }]
    ]);
    const BULB_COLORS = ['#ffcf4d', '#ff8a5a', '#91BEFF', '#c3a6ff', '#fff1c4'];
    const CONFETTI_COLORS = ['var(--accent)', '#f4a261', '#e76f51', '#91beff', '#c3a6ff', 'var(--text)'];
    const FIREWORK_COLORS = [
        ['#ffd36b', '#fff1c4'],
        ['#ff6b6b', '#ffb3b3'],
        ['#91BEFF', '#e3efff'],
        ['#7dffb0', '#d6ffe6'],
        ['#c38bff', '#efe0ff'],
        ['#ff9f43', '#ffd9b0'],
        ['#ff7ad9', '#ffd6f3']
    ];
    const COLOR_VARS = ['--accent', '--sub', '--glow', '--glow2', '--line', '--text', '--bg', '--bg-light', '--bg-dark', '--bar-bg', '--icon-fg'];
    const DEFAULT_SHOTS = 36;
    const MAX_COLORS = 6;
    const MAX_TEXT = 40;
    const LONG_TEXT = 18;
    const LATE_START_MS = 15000;

    let stage = null;
    let shownScene = '';
    let conf = null;
    let options = null;
    let planKey = '';
    let colors = [];
    let phase = null;
    let lastFinal = null;
    let shownYear = null;
    let simulation = null;
    let ticker = 0;
    let parts = {};

    function make(tag, attrs, ...children) {
        const node = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
        for (const [name, value] of Object.entries(attrs || {})) node.setAttribute(name, value);
        node.append(...children);
        return node;
    }

    function styled(node, styles) {
        for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value);
        return node;
    }

    function pad(n) {
        return String(n).padStart(2, '0');
    }

    function rand(a, b) {
        return a + Math.random() * (b - a);
    }

    function setText(node, value) {
        if (node && node.textContent !== value) node.textContent = value;
    }

    function hex(raw) {
        let value = String(raw || '').trim().replace(/^(#|%23)/, '');
        if (/^[0-9a-f]{3}$/i.test(value)) value = value.replace(/./g, '$&$&');
        return /^[0-9a-f]{6}$/i.test(value) ? '#' + value.toLowerCase() : '';
    }

    function channels(color) {
        return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    }

    function rgba(color, alpha) {
        return `rgba(${channels(color).join(', ')}, ${alpha})`;
    }

    function mix(color, toward, amount) {
        return '#' + channels(color).map((c) => pad(Math.round(c + (toward - c) * amount).toString(16))).join('');
    }

    function parseDate(raw) {
        const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(String(raw || '').trim());
        if (!m) return null;
        const [year, month, day, hour, minute] = m.slice(1).map((v) => Number(v || 0));
        if (hour > 23 || minute > 59) return null;
        const date = new Date(year, month - 1, day, hour, minute);
        return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
    }

    function readColors(list) {
        return (Array.isArray(list) ? list : []).map(hex).filter(Boolean).slice(0, MAX_COLORS);
    }

    function readShots(raw) {
        return Math.min(200, Math.max(1, parseInt(raw, 10) || DEFAULT_SHOTS));
    }

    function unit(tag, key, attrs) {
        return make(tag, { ...attrs, 'data-u': key }, key === 'd' ? '0' : '00');
    }

    function finalNumber(tag, className) {
        return make(tag, { class: className, 'data-final': '' }, '10');
    }

    function doneBlock(className) {
        return make('div', { class: className + ' done-pop', 'data-when': 'done' }, make('strong', { 'data-main': '' }), make('span', { 'data-sub': '' }));
    }

    function viewNight() {
        const stars = make('div', { class: 'night-stars' });
        for (let i = 0; i < 70; i++) {
            stars.append(styled(make('i'), {
                left: rand(0, 100).toFixed(2) + '%',
                top: rand(0, 100).toFixed(2) + '%',
                'animation-delay': rand(-3, 0).toFixed(2) + 's',
                transform: `scale(${rand(.5, 1.4).toFixed(2)})`
            }));
        }
        const tile = (key, label) => make('div', { class: 'night-tile' }, unit('span', key, { class: 'num' }), make('span', { class: 'night-unit' }, label));
        return make('div', { class: 'night-scene' }, stars,
            make('div', { class: 'night-title', 'data-title': '', 'data-when': 'count' }),
            make('div', { class: 'night-tiles', 'data-when': 'count' }, tile('d', '天'), tile('h', '時'), tile('m', '分'), tile('s', '秒')),
            make('div', { class: 'night-date num', 'data-date': '', 'data-when': 'count' }),
            make('div', { class: 'night-final', 'data-when': 'final' }, finalNumber('span', 'num final-num')),
            doneBlock('night-done'));
    }

    function lightsWire() {
        const svg = make('svg', { class: 'lights-wire', viewBox: '0 0 1280 230' },
            make('defs', null, make('filter', { id: 'glow', x: '-150%', y: '-150%', width: '400%', height: '400%' }, make('feGaussianBlur', { stdDeviation: 9 }))));
        const palette = colors.length ? colors : BULB_COLORS;
        const curves = [
            [[-30, 24], [320, 200], [640, 34]],
            [[640, 34], [960, 200], [1310, 24]]
        ];
        const steps = 12;
        let index = 0;
        for (const [a, c, b] of curves) {
            svg.append(make('path', { d: `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`, fill: 'none', stroke: '#0b0b14', 'stroke-width': 3 }));
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const at = (k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * c[k] + t * t * b[k];
                const slope = (k) => 2 * (1 - t) * (c[k] - a[k]) + 2 * t * (b[k] - c[k]);
                const angle = Math.atan2(slope(1), slope(0)) * 180 / Math.PI * .35 + (i % 2 ? 10 : -10);
                const color = palette[index % palette.length];
                const bulb = make('g', { class: 'bulb' },
                    make('ellipse', { cx: 0, cy: 26, rx: 18, ry: 22, fill: color, filter: 'url(#glow)', opacity: .9 }),
                    make('ellipse', { cx: 0, cy: 24, rx: 9, ry: 14, fill: color }),
                    make('ellipse', { cx: -3, cy: 19, rx: 2.6, ry: 5, fill: '#fff', opacity: .55 }));
                bulb.style.animationDelay = (-(index * .37) % 2.4).toFixed(2) + 's';
                svg.append(make('g', { transform: `translate(${at(0).toFixed(1)} ${at(1).toFixed(1)}) rotate(${angle.toFixed(1)})` },
                    bulb, make('rect', { x: -5.5, y: 2, width: 11, height: 10, rx: 2, fill: '#2c2b2a' })));
                index++;
            }
        }
        return svg;
    }

    function viewLights() {
        const part = (key, label) => make('div', null, unit('span', key, { class: 'num' }), make('small', null, label));
        return make('div', { class: 'lights-scene' }, lightsWire(),
            make('div', { class: 'lights-body' },
                make('div', { class: 'lights-title', 'data-title': '', 'data-when': 'count' }),
                make('div', { class: 'lights-days', 'data-when': 'count' }, unit('span', 'd', { class: 'num' }), make('small', null, '天')),
                make('div', { class: 'lights-clock', 'data-when': 'count' }, part('h', '時'), part('m', '分'), part('s', '秒')),
                make('div', { class: 'lights-final', 'data-when': 'final' }, finalNumber('span', 'num final-num')),
                doneBlock('lights-done')));
    }

    function viewCard() {
        const confetti = make('div', { class: 'card-confetti' });
        const palette = colors.length ? colors : CONFETTI_COLORS;
        for (let i = 0; i < 26; i++) {
            const x = Math.random() < .5 ? rand(4, 22) : rand(78, 96);
            confetti.append(styled(make('i'), {
                left: x.toFixed(1) + '%',
                top: rand(4, 94).toFixed(1) + '%',
                background: palette[i % palette.length],
                transform: `rotate(${rand(0, 180).toFixed(0)}deg) scale(${rand(.6, 1.1).toFixed(2)})`
            }));
        }
        const burst = make('svg', { class: 'card-burst', viewBox: '0 0 120 120' });
        for (let i = 0; i < 12; i++) {
            const angle = i * Math.PI / 6;
            const point = (radius) => [60 + Math.cos(angle) * radius, 60 + Math.sin(angle) * radius].map((n) => n.toFixed(1));
            const color = i % 2 ? colors[1] || colors[0] || '#91beff' : 'var(--accent)';
            const [cx, cy] = point(56);
            burst.append(
                styled(make('path', { d: `M${point(18).join(' ')}L${point(50).join(' ')}`, 'stroke-width': 4, 'stroke-linecap': 'round' }), { stroke: color }),
                styled(make('circle', { cx, cy, r: 3 }), { fill: color }));
        }
        burst.append(styled(make('circle', { cx: 60, cy: 60, r: 7 }), { fill: 'var(--text)' }));
        const label = (text) => make('i', null, text);
        return make('div', { class: 'card-scene' }, make('div', { class: 'card-inner' }, confetti, burst,
            make('div', { class: 'card-title', 'data-title': '', 'data-when': 'count' }),
            make('div', { class: 'card-days', 'data-when': 'count' }, unit('b', 'd'), make('small', null, '天')),
            make('div', { class: 'card-clock', 'data-when': 'count' }, unit('span', 'h'), label('時'), unit('span', 'm'), label('分'), unit('span', 's'), label('秒')),
            make('div', { class: 'card-final', 'data-when': 'final' }, finalNumber('b', 'final-num')),
            make('div', { class: 'card-done done-pop', 'data-when': 'done' }, make('strong', { 'data-main': '' })),
            make('div', { class: 'card-script' }, 'Happy New Year')));
    }

    function viewBar() {
        const icon = make('svg', { viewBox: '0 0 48 48', fill: 'none', stroke: 'currentColor', 'stroke-width': 3.4, 'stroke-linecap': 'round' },
            make('path', { d: 'M24 6v8M24 34v8M6 24h8M34 24h8M11.3 11.3l5.6 5.6M31.1 31.1l5.6 5.6M11.3 36.7l5.6-5.6M31.1 16.9l5.6-5.6' }),
            make('circle', { cx: 24, cy: 24, r: 3.5, fill: 'currentColor', stroke: 'none' }));
        return make('div', { class: 'bar-scene' }, make('div', { class: 'bar' },
            make('div', { class: 'bar-icon' }, icon),
            make('div', { class: 'bar-text' },
                make('div', { class: 'bar-title', 'data-title': '', 'data-when': 'count' }),
                make('div', { class: 'bar-title', 'data-title': '', 'data-when': 'final' }),
                make('div', { class: 'bar-time', 'data-when': 'count' }, unit('span', 'd', { class: 'num' }), make('small', null, '天'), make('span', { class: 'num', 'data-hms': '' }, '00:00:00')),
                make('div', { class: 'bar-final', 'data-when': 'final' }, finalNumber('span', 'num final-num')),
                doneBlock('bar-done'))));
    }

    const fireworks = (function () {
        let canvas = null;
        let ctx = null;
        let width = 0;
        let height = 0;
        let rockets = [];
        let sparks = [];
        let launched = 0;
        let running = false;
        let frameId = 0;
        let nextLaunch = 0;
        let last = 0;

        function resize() {
            if (!canvas) {
                canvas = document.getElementById('fireworks');
                ctx = canvas.getContext('2d');
            }
            const dpr = Math.min(global.devicePixelRatio || 1, 2);
            width = global.innerWidth;
            height = global.innerHeight;
            canvas.width = width * dpr;
            canvas.height = height * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function scale() {
            return Math.min(width, height) / 720;
        }

        function palette() {
            if (!colors.length) return FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
            const color = colors[Math.floor(Math.random() * colors.length)];
            return [color, mix(color, 255, .6)];
        }

        function launch() {
            const u = scale();
            const apex = rand(height * .12, height * .45);
            const g = .09 * u;
            rockets.push({ x: rand(width * .15, width * .85), y: height + 6, vx: rand(-.6, .6) * u, vy: -Math.sqrt(2 * g * (height - apex)), g, pal: palette() });
            launched++;
        }

        function explode(rocket) {
            const u = scale();
            const kind = Math.random();
            const willow = kind >= .45 && kind < .6;
            const count = Math.round(rand(70, 110));
            for (let i = 0; i < count; i++) {
                const angle = (i / count) * Math.PI * 2 + rand(-.05, .05);
                const speed = (kind < .25 ? 5.6 : kind < .45 ? rand(1.4, 4.2) : rand(1, 6.2)) * u;
                sparks.push({
                    x: rocket.x,
                    y: rocket.y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    life: willow ? rand(110, 150) : rand(55, 85),
                    age: 0,
                    size: rand(1.8, 3) * Math.max(u, .5),
                    color: willow ? (colors.length ? rocket.pal[0] : '#ffd36b') : rocket.pal[Math.random() < .75 ? 0 : 1],
                    drag: willow ? .975 : .955,
                    grav: (willow ? .03 : .045) * u,
                    flicker: Math.random() < .3
                });
            }
            sparks.push({ x: rocket.x, y: rocket.y, vx: 0, vy: 0, life: 7, age: 0, size: 18 * Math.max(u, .5), drag: 1, grav: 0, flash: true });
        }

        function dot(x, y, radius, fill, alpha) {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = fill;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
        }

        function moveRocket(rocket, dt) {
            rocket.vy += rocket.g * dt;
            rocket.x += rocket.vx * dt;
            rocket.y += rocket.vy * dt;
            dot(rocket.x, rocket.y, 2.2 * Math.max(scale(), .5), rocket.pal[1], .9);
            if (rocket.vy < -.4 * scale()) return true;
            explode(rocket);
            return false;
        }

        function moveSpark(spark, dt) {
            spark.age += dt;
            if (spark.age >= spark.life) return false;
            const drag = Math.pow(spark.drag, dt);
            spark.vx *= drag;
            spark.vy = spark.vy * drag + spark.grav * dt;
            spark.x += spark.vx * dt;
            spark.y += spark.vy * dt;
            const alpha = 1 - spark.age / spark.life;
            if (spark.flash) {
                const glow = ctx.createRadialGradient(spark.x, spark.y, 0, spark.x, spark.y, spark.size);
                glow.addColorStop(0, `rgba(255,255,255,${(alpha * .8).toFixed(3)})`);
                glow.addColorStop(1, 'rgba(255,255,255,0)');
                dot(spark.x, spark.y, spark.size, glow, 1);
                return true;
            }
            const shown = spark.flicker && Math.random() < .35 ? alpha * .3 : alpha;
            dot(spark.x, spark.y, spark.size * (.6 + shown * .4), spark.color, shown);
            return true;
        }

        function frame(now) {
            const dt = Math.min((now - last) / 16.7, 3);
            last = now;

            if (launched < options.shots && now >= nextLaunch) {
                const burst = Math.random() < .25 ? Math.min(3, options.shots - launched) : 1;
                for (let i = 0; i < burst; i++) launch();
                nextLaunch = now + rand(260, 720);
            }

            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0,0,0,.22)';
            ctx.fillRect(0, 0, width, height);
            ctx.globalCompositeOperation = 'lighter';
            rockets = rockets.filter((rocket) => moveRocket(rocket, dt));
            sparks = sparks.filter((spark) => moveSpark(spark, dt));
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';

            if (launched >= options.shots && !rockets.length && !sparks.length) stop();
            else frameId = requestAnimationFrame(frame);
        }

        function start() {
            if (running) return;
            running = true;
            launched = 0;
            last = performance.now();
            nextLaunch = last;
            frameId = requestAnimationFrame(frame);
        }

        function stop() {
            running = false;
            cancelAnimationFrame(frameId);
            rockets = [];
            sparks = [];
            if (ctx) ctx.clearRect(0, 0, width, height);
        }

        return { start, stop, resize };
    })();

    function applyColors(config) {
        const accent = hex(config.accent);
        const text = hex(config.text);
        const bg = hex(config.bg);
        const values = {};
        if (accent) {
            Object.assign(values, { '--accent': accent, '--sub': rgba(accent, .78), '--glow': rgba(accent, .58), '--glow2': rgba(accent, .3), '--line': rgba(accent, .55) });
        }
        if (text) values['--text'] = text;
        if (bg) {
            Object.assign(values, { '--bg': bg, '--bg-light': mix(bg, 255, .22), '--bg-dark': mix(bg, 0, .55), '--bar-bg': rgba(bg, .88), '--icon-fg': bg });
        }
        for (const name of COLOR_VARS) {
            if (values[name]) document.body.style.setProperty(name, values[name]);
            else document.body.style.removeProperty(name);
        }
    }

    function resolve(now) {
        const simulated = simulation && simulation.target;
        if (options.fixed) return { target: simulated || options.fixed, year: options.fixed.getFullYear() };
        const year = now.getFullYear();
        if (!simulated && now < new Date(year, 0, 2)) return { target: new Date(year, 0, 1), year };
        return { target: simulated || new Date(year + 1, 0, 1), year: year + 1 };
    }

    function applyYear(year) {
        if (year === shownYear) return;
        shownYear = year;
        const fill = (text) => text.replace(/\[y\]/g, String(year));
        const title = options.title ? fill(options.title) : options.fixed ? '倒數還有' : `距離 ${year} 年還有`;
        const end = options.end ? fill(options.end) : options.fixed ? '時間到！' : '新年快樂！';
        stage.querySelectorAll('[data-title]').forEach((node) => setText(node, title));
        setText(parts.main, end);
        parts.main.classList.toggle('is-long', Array.from(end).length > LONG_TEXT);
        setText(parts.sub, `Happy New Year ${year}`);
        const day = options.fixed || new Date(year, 0, 1);
        const time = day.getHours() || day.getMinutes() ? ` ${pad(day.getHours())}:${pad(day.getMinutes())}` : '';
        setText(parts.date, `${day.getFullYear()}.${pad(day.getMonth() + 1)}.${pad(day.getDate())}${time}`);
    }

    function enterPhase(next, lateMs) {
        const first = phase === null;
        phase = next;
        lastFinal = null;
        document.body.classList.toggle('is-final', next === 'final');
        document.body.classList.toggle('is-done', next === 'done');
        if (next !== 'done') fireworks.stop();
        else if (options.fireworks && (!first || lateMs < LATE_START_MS)) fireworks.start();
    }

    function tick() {
        const now = new Date();
        const { target, year } = resolve(now);
        applyYear(year);
        const left = Math.max(0, Math.ceil((target - now) / 1000));
        const next = left === 0 ? 'done' : options.final && left <= 10 ? 'final' : 'count';
        if (next !== phase) enterPhase(next, now - target);

        if (next === 'final' && left !== lastFinal) {
            lastFinal = left;
            setText(parts.final, String(left));
            parts.final.classList.remove('final-num');
            void parts.final.offsetWidth;
            parts.final.classList.add('final-num');
        }

        const hours = pad(Math.floor(left % 86400 / 3600));
        const minutes = pad(Math.floor(left % 3600 / 60));
        const seconds = pad(left % 60);
        setText(parts.d, String(Math.floor(left / 86400)));
        setText(parts.h, hours);
        setText(parts.m, minutes);
        setText(parts.s, seconds);
        setText(parts.hms, `${hours}:${minutes}:${seconds}`);
    }

    function fit() {
        const scale = Math.min(global.innerWidth / conf.w, global.innerHeight / conf.h);
        stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    }

    function build() {
        stage.style.width = conf.w + 'px';
        stage.style.height = conf.h + 'px';
        stage.replaceChildren(conf.view());
        parts = {};
        stage.querySelectorAll('[data-u]').forEach((node) => { parts[node.dataset.u] = node; });
        for (const name of ['hms', 'date', 'main', 'sub', 'final']) parts[name] = stage.querySelector(`[data-${name}]`);
        parts.script = stage.querySelector('.card-script');
        lastFinal = null;
        fit();
    }

    function fireworksOn(choice) {
        if (choice === '1' || choice === '0') return choice === '1';
        return conf.fireworks || !!(simulation && simulation.force);
    }

    function render(config) {
        if (!stage) {
            stage = document.getElementById('stage');
            fireworks.resize();
            global.addEventListener('resize', () => {
                fit();
                fireworks.resize();
            });
        }
        const style = STYLES.has(config.style) ? config.style : 'night';
        conf = STYLES.get(style);
        colors = readColors(config.fwColors);
        const fixed = config.target === 'custom' ? parseDate(config.customDate) : null;
        options = {
            choice: config.fireworks,
            fireworks: fireworksOn(config.fireworks),
            shots: readShots(config.shots),
            final: config.final !== false,
            title: String(config.title || '').trim().slice(0, MAX_TEXT),
            end: String(config.end || '').trim().slice(0, MAX_TEXT),
            fixed
        };

        const scene = JSON.stringify([style, colors]);
        if (scene !== shownScene) {
            shownScene = scene;
            build();
        }
        const nextPlan = String(fixed && fixed.getTime());
        if (nextPlan !== planKey) {
            planKey = nextPlan;
            phase = null;
        }
        if (!options.fireworks) fireworks.stop();

        document.body.dataset.style = style;
        document.body.classList.toggle('is-transparent', config.transparent === true);
        document.getElementById('fireworks').style.zIndex = conf.front ? '2' : '';
        if (parts.sub) parts.sub.hidden = !!fixed;
        if (parts.script) parts.script.hidden = !!fixed;
        applyColors(config);
        shownYear = null;
        tick();
        if (!ticker) ticker = setInterval(tick, 200);
    }

    function simulate(seconds, force) {
        const wait = Math.min(600, Math.max(0, parseInt(seconds, 10) || 0));
        simulation = wait ? { target: new Date(Date.now() + wait * 1000), force: !!force } : null;
        phase = null;
        fireworks.stop();
        if (!options) return;
        options.fireworks = fireworksOn(options.choice);
        tick();
    }

    global.NekoNewYear = {
        render,
        simulate,
        parseDate,
        hex,
        readColors,
        readShots,
        palette: (style) => STYLES.get(style) || STYLES.get('night'),
        styles: [...STYLES.keys()]
    };
})(window);
