// 畫面的樣式與倒數邏輯，網頁版和離線版內容相同（static/xmas-countdown/ 和 server/tools/xmas-countdown/public/），改一邊要一起改另一邊。
(function (global) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const SVG_TAGS = new Set(['svg', 'path', 'circle', 'ellipse', 'rect', 'g', 'defs', 'filter', 'feGaussianBlur']);
    const STYLES = new Map([
        ['snow', { w: 1280, h: 720, snow: true, view: viewSnow }],
        ['lights', { w: 1280, h: 720, snow: false, view: viewLights }],
        ['card', { w: 720, h: 720, snow: false, view: viewCard }],
        ['bar', { w: 580, h: 124, snow: false, view: viewBar }],
        ['text', { w: 0, h: 0, snow: false, view: viewText }]
    ]);
    const TITLES = { day: '距離聖誕節還有', eve: '距離平安夜還有', custom: '倒數還有' };
    const BULB_COLORS = ['#ff5a5a', '#ffcf4d', '#55e09a', '#91BEFF', '#ff8ad1'];
    const MAX_TEXT = 40;
    const LONG_TEXT = 18;

    let stage = null;
    let shownStyle = '';
    let conf = null;
    let plan = null;
    let scale = 1;
    let ticker = 0;
    let parts = {};

    function make(tag, attrs, ...children) {
        const node = SVG_TAGS.has(tag) ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
        for (const [name, value] of Object.entries(attrs || {})) node.setAttribute(name, value);
        node.append(...children);
        return node;
    }

    function pad(n) {
        return String(n).padStart(2, '0');
    }

    function setText(node, value) {
        if (node && node.textContent !== value) node.textContent = value;
    }

    function parseDate(raw) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(raw || '').trim());
        if (!m) return null;
        const [year, month, day] = m.slice(1).map(Number);
        const date = new Date(year, month - 1, day);
        return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
    }

    function unit(tag, key, attrs) {
        return make(tag, { ...attrs, 'data-u': key }, key === 'd' ? '0' : '00');
    }

    function merry(className) {
        return make('div', { class: className, 'data-when': 'merry' }, make('strong', { 'data-main': '' }), make('span', { 'data-sub': '' }, 'Merry Christmas'));
    }

    function viewSnow() {
        const cap = () => make('div', { class: 'snow-cap' }, make('svg', { viewBox: '0 0 226 46', preserveAspectRatio: 'none' },
            make('path', { fill: '#fff', d: 'M8 20C8 8 18 4 30 4h166c12 0 22 4 22 16 0 10-8 14-14 12-4 10-14 12-20 4-6 8-16 10-22 2-8 10-18 10-24 0-6 10-18 12-26 2-8 10-20 8-24-2-8 8-18 8-22-2-6 6-16 6-20-4C18 32 8 30 8 20z' })));
        const tile = (key, label) => make('div', { class: 'snow-tile' }, cap(), unit('span', key, { class: 'num' }), make('span', { class: 'snow-unit' }, label));
        return make('div', { class: 'snow-scene' },
            make('div', { class: 'snow-title', 'data-title': '', 'data-when': 'count' }),
            make('div', { class: 'snow-tiles', 'data-when': 'count' }, tile('d', '天'), tile('h', '時'), tile('m', '分'), tile('s', '秒')),
            merry('snow-merry'),
            make('div', { class: 'snow-date num', 'data-date': '' }));
    }

    function lightsWire() {
        const svg = make('svg', { class: 'lights-wire', viewBox: '0 0 1280 230' },
            make('defs', null, make('filter', { id: 'glow', x: '-150%', y: '-150%', width: '400%', height: '400%' }, make('feGaussianBlur', { stdDeviation: 9 }))));
        const curves = [
            [[-30, 24], [320, 200], [640, 34]],
            [[640, 34], [960, 200], [1310, 24]]
        ];
        const steps = 12;
        let index = 0;
        for (const [a, c, b] of curves) {
            svg.append(make('path', { d: `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`, fill: 'none', stroke: '#1b120c', 'stroke-width': 3 }));
            for (let i = 1; i < steps; i++) {
                const t = i / steps;
                const at = (k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * c[k] + t * t * b[k];
                const slope = (k) => 2 * (1 - t) * (c[k] - a[k]) + 2 * t * (b[k] - c[k]);
                const angle = Math.atan2(slope(1), slope(0)) * 180 / Math.PI * .35 + (i % 2 ? 10 : -10);
                const color = BULB_COLORS[index % BULB_COLORS.length];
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
                merry('lights-merry')));
    }

    function viewCard() {
        const holly = (corner) => make('svg', { class: 'card-holly ' + corner, viewBox: '0 0 150 110' },
            make('path', { fill: '#1f5c3d', d: 'M10 30c18-6 30 4 44 0-4 10 4 18-2 28-12-4-24 6-38-2 6-8-8-16-4-26z' }),
            make('path', { fill: '#2c7a52', d: 'M50 16c16 8 30-2 42 6-8 8-4 20-12 26-10-8-24-2-34-12 8-6 0-14 4-20z' }),
            make('circle', { cx: 56, cy: 44, r: 9, fill: '#c62f3a' }),
            make('circle', { cx: 70, cy: 50, r: 8, fill: '#d8434d' }),
            make('circle', { cx: 60, cy: 58, r: 7.5, fill: '#b02631' }));
        const balls = [[42, 40, '#c62f3a'], [58, 58, '#e2a93b'], [36, 70, '#e2a93b'], [62, 84, '#c62f3a'], [30, 90, '#c62f3a']];
        const tree = make('svg', { class: 'card-tree', viewBox: '0 0 96 110' },
            make('path', { fill: '#1f5c3d', d: 'M48 14l24 30H60l22 28H66l20 26H10l20-26H14l22-28H24z' }),
            make('rect', { x: 42, y: 98, width: 12, height: 10, rx: 2, fill: '#7a4a2a' }),
            make('path', { fill: '#e2a93b', d: 'M48 2l3.2 6.6 7.3.9-5.4 5 1.4 7.2L48 18.2l-6.5 3.5 1.4-7.2-5.4-5 7.3-.9z' }),
            ...balls.map(([cx, cy, fill]) => make('circle', { cx, cy, r: 4, fill })));
        const label = (text) => make('i', null, text);
        return make('div', { class: 'card-scene' }, make('div', { class: 'card-inner' },
            holly('tl'), holly('br'), tree,
            make('div', { class: 'card-title', 'data-title': '', 'data-when': 'count' }),
            make('div', { class: 'card-days', 'data-when': 'count' }, unit('b', 'd'), make('small', null, '天')),
            make('div', { class: 'card-clock', 'data-when': 'count' }, unit('span', 'h'), label('時'), unit('span', 'm'), label('分'), unit('span', 's'), label('秒')),
            make('div', { class: 'card-merry', 'data-when': 'merry' }, make('strong', { 'data-main': '' })),
            make('div', { class: 'card-script', 'data-sub': '' }, 'Merry Christmas')));
    }

    function viewBar() {
        const icon = make('svg', { viewBox: '0 0 48 48' },
            make('path', { fill: 'currentColor', d: 'M24 4l9 12h-5l8 11h-5l9 12H8l9-12h-5l8-11h-5z' }),
            make('rect', { x: 21, y: 39, width: 6, height: 6, rx: 1, fill: 'currentColor' }));
        return make('div', { class: 'bar-scene' }, make('div', { class: 'bar' },
            make('div', { class: 'bar-icon' }, icon),
            make('div', { class: 'bar-text' },
                make('div', { class: 'bar-title', 'data-title': '', 'data-when': 'count' }),
                make('div', { class: 'bar-time', 'data-when': 'count' }, unit('span', 'd', { class: 'num' }), make('small', null, '天'), make('span', { class: 'num', 'data-hms': '' }, '00:00:00')),
                merry('bar-merry'))));
    }

    function viewText() {
        return make('p', { class: 'time_display', id: 'timer' });
    }

    function doneText(isChristmas) {
        if (!isChristmas) return '時間到！';
        if (shownStyle === 'text') return '🎄 聖誕快樂！';
        return shownStyle === 'card' ? '聖誕快樂' : '聖誕快樂！';
    }

    function makePlan(config) {
        const fixed = config.target === 'custom' ? parseDate(config.customDate) : null;
        const mode = fixed ? 'custom' : config.target === 'eve' ? 'eve' : 'day';
        const isChristmas = !fixed || (fixed.getMonth() === 11 && (fixed.getDate() === 24 || fixed.getDate() === 25));
        return {
            fixed,
            day: mode === 'eve' ? 24 : 25,
            isChristmas,
            title: String(config.title || '').trim().slice(0, MAX_TEXT) || TITLES[mode],
            end: String(config.end || '').trim().slice(0, MAX_TEXT) || doneText(isChristmas)
        };
    }

    function targetFor(now) {
        if (plan.fixed) return plan.fixed;
        const year = now.getFullYear() + (now >= new Date(now.getFullYear(), 11, 26) ? 1 : 0);
        return new Date(year, 11, plan.day);
    }

    function tick() {
        const now = new Date();
        const target = targetFor(now);
        const done = now >= target;
        const left = Math.max(0, Math.floor((target - now) / 1000));
        const days = Math.floor(left / 86400);
        const hours = pad(Math.floor(left % 86400 / 3600));
        const minutes = pad(Math.floor(left % 3600 / 60));
        const seconds = pad(left % 60);
        const end = plan.end.replace(/\[y\]/g, String(target.getFullYear()));

        document.body.classList.toggle('is-merry', done);
        setText(parts.d, String(days));
        setText(parts.h, hours);
        setText(parts.m, minutes);
        setText(parts.s, seconds);
        setText(parts.hms, `${hours}:${minutes}:${seconds}`);
        setText(parts.date, `${target.getFullYear()}.${pad(target.getMonth() + 1)}.${pad(target.getDate())}`);
        setText(parts.main, end);
        if (parts.main) parts.main.classList.toggle('is-long', Array.from(end).length > LONG_TEXT);
        setText(parts.line, done ? end : `${plan.title}${days > 0 ? ` ${pad(days)} 天` : ''} ${hours} 時 ${minutes} 分 ${seconds} 秒`);
    }

    function fit() {
        if (!conf.w) {
            scale = 1;
            stage.style.transform = '';
            return;
        }
        scale = Math.min(global.innerWidth / conf.w, global.innerHeight / conf.h);
        stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    }

    const snow = (function () {
        let canvas = null;
        let ctx = null;
        let flakes = [];
        let running = false;
        let frameId = 0;
        let last = 0;

        function flake(anywhere) {
            return {
                x: Math.random() * global.innerWidth,
                y: anywhere ? Math.random() * global.innerHeight : -10,
                r: (Math.random() * 2.6 + 1) * Math.max(scale, .5),
                v: Math.random() * .6 + .4,
                a: Math.random() * Math.PI * 2,
                o: Math.random() * .5 + .45
            };
        }

        function resize() {
            if (!running) return;
            const dpr = Math.min(global.devicePixelRatio || 1, 2);
            canvas.width = global.innerWidth * dpr;
            canvas.height = global.innerHeight * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = Math.round(global.innerWidth * global.innerHeight / 9000);
            while (flakes.length < count) flakes.push(flake(true));
            flakes.length = count;
        }

        function frame(now) {
            const dt = Math.min((now - last) / 16.7, 3);
            last = now;
            ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
            ctx.fillStyle = '#fff';
            flakes.forEach((f, i) => {
                f.a += .012 * dt;
                f.y += f.v * dt * (1 + f.r * .25);
                f.x += Math.sin(f.a) * .45 * dt;
                if (f.y > global.innerHeight + 10) flakes[i] = flake(false);
                ctx.globalAlpha = f.o;
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            });
            frameId = requestAnimationFrame(frame);
        }

        function set(on) {
            if (on === running) return;
            running = on;
            canvas = canvas || document.getElementById('snowfall');
            ctx = ctx || canvas.getContext('2d');
            canvas.hidden = !on;
            cancelAnimationFrame(frameId);
            if (!on) return;
            flakes = [];
            resize();
            last = performance.now();
            frameId = requestAnimationFrame(frame);
        }

        return { set, resize };
    })();

    function build(style) {
        shownStyle = style;
        conf = STYLES.get(style);
        stage.style.width = conf.w ? conf.w + 'px' : '';
        stage.style.height = conf.h ? conf.h + 'px' : '';
        stage.replaceChildren(conf.view());
        parts = {};
        stage.querySelectorAll('[data-u]').forEach((node) => { parts[node.dataset.u] = node; });
        parts.hms = stage.querySelector('[data-hms]');
        parts.date = stage.querySelector('[data-date]');
        parts.main = stage.querySelector('[data-main]');
        parts.sub = stage.querySelector('[data-sub]');
        parts.line = stage.querySelector('.time_display');
        fit();
    }

    function applyTextLook(config) {
        const root = document.documentElement.style;
        const set = (name, value) => (value ? root.setProperty(name, value) : root.removeProperty(name));
        set('--timer-font-color', config.color);
        set('--timer-outline-color', config.outline);
        parts.line.style.fontFamily = config.font || '';
        parts.line.style.fontSize = config.fontSize || '';
    }

    function render(config) {
        if (!stage) {
            stage = document.getElementById('stage');
            global.addEventListener('resize', () => {
                fit();
                snow.resize();
            });
        }
        const style = STYLES.has(config.style) ? config.style : 'snow';
        if (style !== shownStyle) build(style);
        document.body.dataset.style = style;
        document.body.classList.toggle('is-transparent', config.transparent === true);
        plan = makePlan(config);
        stage.querySelectorAll('[data-title]').forEach((node) => setText(node, plan.title));
        if (parts.sub) parts.sub.hidden = !plan.isChristmas;
        if (parts.line) applyTextLook(config);
        snow.set(config.snow === '1' || (config.snow !== '0' && conf.snow));
        tick();
        if (!ticker) ticker = setInterval(tick, 250);
    }

    global.NekoXmas = { render, parseDate, styles: [...STYLES.keys()] };
})(window);
