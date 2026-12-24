(function () {
    'use strict';

    const { toast, confirm, saveBlob, celebrate, copied } = window.NekoUI;
    const STORAGE_KEY = 'nekolive-superchat-card';
    const FONT = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';
    const LH = 1.4;

    function gr(angle, stops) { return { angle: angle, stops: stops.map(s => ({ pos: s[0], color: s[1] })) }; }
    function g65(a, b) { return gr(65, [[0, a], [1, b]]); }
    function solid(c) { return gr(0, [[0, c], [1, c]]); }

    const YOUTUBE_TIERS = [
        { key: 'yt-blue', name: '藍', head: solid('#1565C0'), body: solid('#1E88E5'), text: '#FFFFFF', outline: '#000000', min: { twd: 15, usd: 1, jpy: 100 } },
        { key: 'yt-cyan', name: '水藍', head: solid('#00B8D4'), body: solid('#00E5FF'), text: '#000000', outline: '#FFFFFF', min: { twd: 30, usd: 2, jpy: 200 } },
        { key: 'yt-green', name: '綠', head: solid('#00BFA5'), body: solid('#1DE9B6'), text: '#000000', outline: '#FFFFFF', min: { twd: 75, usd: 5, jpy: 500 } },
        { key: 'yt-yellow', name: '黃', head: solid('#FFB300'), body: solid('#FFCA28'), text: '#000000DF', outline: '#FFFFFF', min: { twd: 150, usd: 10, jpy: 1000 } },
        { key: 'yt-orange', name: '橘', head: solid('#E65100'), body: solid('#F57C00'), text: '#FFFFFFDF', outline: '#000000', min: { twd: 300, usd: 20, jpy: 2000 } },
        { key: 'yt-magenta', name: '桃紅', head: solid('#C2185B'), body: solid('#E91E63'), text: '#FFFFFF', outline: '#000000', min: { twd: 750, usd: 50, jpy: 5000 } },
        { key: 'yt-red', name: '紅', head: solid('#D00000'), body: solid('#E62117'), text: '#FFFFFF', outline: '#000000', min: { twd: 1500, usd: 100, jpy: 10000 } }
    ];

    const PLATFORM_TIERS = [
        { key: 'scrank0', name: '藍', head: g65('#85AFDE', '#1565C0'), text: '#000000', outline: '#FFFFFF', min: null },
        { key: 'scrank1', name: '天藍', head: g65('#9CE1EC', '#00B8D4'), text: '#000000', outline: '#FFFFFF', min: { twd: 0 } },
        { key: 'scrank2', name: '青綠', head: g65('#92DFD5', '#00BFA5'), text: '#000000', outline: '#FFFFFF', min: { twd: 75 } },
        { key: 'scrank3', name: '黃', head: g65('#FEE4A8', '#FFB300'), text: '#000000', outline: '#FFFFFF', min: { twd: 150 } },
        { key: 'scrank4', name: '橘', head: g65('#E8A079', '#E65100'), text: '#000000', outline: '#FFFFFF', min: { twd: 300 } },
        { key: 'scrank5', name: '桃紅', head: g65('#E48AAD', '#C2185B'), text: '#000000', outline: '#FFFFFF', min: { twd: 750 } },
        { key: 'scrank6', name: '紅', head: g65('#E07676', '#D00000'), text: '#000000', outline: '#FFFFFF', min: { twd: 1500 } },
        {
            key: 'scrank7', name: '彩虹', text: '#000000', outline: '#FFFFFF', min: { twd: 5000 },
            head: gr(90, [[0, '#FF4A4A'], [0.16, '#FB8F59'], [0.34, '#E4E452'], [0.51, '#3DFF3D'], [0.69, '#4AC7FF'], [0.84, '#4C82FF'], [1, '#FF4CFF']])
        },
        {
            key: 'scrank8', name: '金', text: '#000000', outline: '#FFFFFF', min: { twd: 10000 },
            head: gr(90, [[0, '#BF953F'], [0.25, '#FCF6BA'], [0.5, '#B38728'], [0.75, '#FBF5B7'], [1, '#AA771C']])
        }
    ];
    PLATFORM_TIERS.forEach(t => { if (!t.body) t.body = t.head; });

    const SOURCES = {
        youtube: { tiers: YOUTUBE_TIERS, bases: true },
        platform: { tiers: PLATFORM_TIERS, bases: false }
    };

    const BASE_LABEL = { twd: 'NT$', usd: '$', jpy: '¥' };

    function baseFor(source, base) { return SOURCES[source].bases ? base : 'twd'; }

    function tierByKey(source, key) {
        const list = SOURCES[source].tiers;
        return list.find(t => t.key === key) || list[0];
    }

    function ladderOf(source, base) {
        const k = baseFor(source, base);
        return SOURCES[source].tiers.filter(t => t.min && t.min[k] != null);
    }

    function autoTier(amount, source, base) {
        const k = baseFor(source, base);
        const list = ladderOf(source, base);
        const n = Number(amount) || 0;
        let sel = list[0];
        for (const t of list) {
            if (n >= t.min[k]) sel = t;
        }
        return sel;
    }

    function fmt(n) { return Number(n).toLocaleString('en-US'); }

    function tierRange(tier, source, base) {
        const k = baseFor(source, base);
        if (!tier.min || tier.min[k] == null) return '手動指定';
        const list = ladderOf(source, base);
        const idx = list.indexOf(tier);
        const unit = BASE_LABEL[k];
        if (idx === list.length - 1) return unit + fmt(tier.min[k]) + ' 以上';
        return unit + fmt(tier.min[k]) + ' ~ ' + fmt(list[idx + 1].min[k] - 1);
    }

    const el = (id) => document.getElementById(id);
    const canvas = el('preview');
    const ctx = canvas.getContext('2d');

    let avatarImage = null;

    const DEFAULTS = {
        style: '1',
        name: '路過的一位觀眾',
        amount: '150',
        currency: 'NT$',
        comment: '這是一筆贊助測試。',
        avatarMode: 'default',
        showName: true,
        showAmount: true,
        comma: true,
        autoWidth: true,
        width: 440,
        radius: 4,
        source: 'youtube',
        base: 'twd',
        colorMode: 'auto',
        tierKey: 'yt-yellow',
        head1: '#FFB300',
        head2: '#FFB300',
        body1: '#FFCA28',
        body2: '#FFCA28',
        text: '#000000',
        outline: '#FFFFFF',
        useOutline: false,
        scale: '2',
        bgMode: 'transparent',
        bgColor: '#27262B',
        padding: 0
    };

    const TEXT_MAX = { name: 60, amount: 40, currency: 8, comment: 5000 };
    const LIMITS = { width: [200, 1600], radius: [0, 60], padding: [0, 200] };
    const CHOICES = {
        style: ['1', '2'],
        avatarMode: ['default', 'upload', 'none'],
        source: ['youtube', 'platform'],
        base: ['twd', 'usd', 'jpy'],
        colorMode: ['auto', 'tier', 'custom'],
        scale: ['1', '2', '3', '4'],
        bgMode: ['transparent', 'color']
    };
    const COLOR_KEYS = ['head1', 'head2', 'body1', 'body2', 'text', 'outline', 'bgColor'];
    const SWITCH_KEYS = ['showName', 'showAmount', 'comma', 'autoWidth', 'useOutline'];

    const fieldOf = (key) => el('f' + key[0].toUpperCase() + key.slice(1));

    let state = { ...DEFAULTS };

    function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

    function clean(raw) {
        const out = { ...DEFAULTS };
        if (!raw || typeof raw !== 'object') return out;
        const has = (key) => Object.hasOwn(raw, key);
        for (const key of Object.keys(TEXT_MAX)) {
            if (has(key) && ['string', 'number'].includes(typeof raw[key])) out[key] = String(raw[key]).slice(0, TEXT_MAX[key]);
        }
        for (const key of Object.keys(CHOICES)) {
            if (has(key) && CHOICES[key].includes(String(raw[key]))) out[key] = String(raw[key]);
        }
        for (const key of COLOR_KEYS) {
            if (has(key) && /^#[0-9a-f]{6}$/i.test(raw[key])) out[key] = raw[key];
        }
        for (const key of SWITCH_KEYS) {
            if (has(key) && typeof raw[key] === 'boolean') out[key] = raw[key];
        }
        for (const key of Object.keys(LIMITS)) {
            const value = parseFloat(raw[key]);
            if (has(key) && Number.isFinite(value)) out[key] = clamp(value, ...LIMITS[key]);
        }
        if (parseFloat(out.amount) < 0) out.amount = '0';
        const tiers = SOURCES[out.source].tiers;
        const tier = has('tierKey') && tiers.find((t) => t.key === raw.tierKey);
        out.tierKey = tier ? tier.key : autoTier(out.amount, out.source, out.base).key;
        return out;
    }

    function readForm() {
        const raw = { colorMode: state.colorMode, tierKey: state.tierKey };
        for (const key of [...Object.keys(TEXT_MAX), ...Object.keys(LIMITS), ...COLOR_KEYS, 'style', 'avatarMode', 'source', 'base', 'scale', 'bgMode']) raw[key] = fieldOf(key).value;
        for (const key of SWITCH_KEYS) raw[key] = fieldOf(key).checked;
        return clean(raw);
    }

    function writeForm(s) {
        for (const key of [...Object.keys(TEXT_MAX), ...Object.keys(LIMITS), ...COLOR_KEYS, 'style', 'avatarMode', 'source', 'base', 'scale', 'bgMode']) fieldOf(key).value = s[key];
        for (const key of SWITCH_KEYS) fieldOf(key).checked = s[key];
    }

    function currentPalette(s) {
        if (s.colorMode === 'tier') return tierByKey(s.source, s.tierKey);
        if (s.colorMode === 'custom') {
            return {
                key: 'custom',
                name: '自訂',
                head: g65(s.head1, s.head2),
                body: g65(s.body1, s.body2),
                text: s.text,
                outline: s.outline
            };
        }
        return autoTier(s.amount, s.source, s.base);
    }

    function makeFill(c, fill, x, y, w, h) {
        const stops = fill.stops;
        if (stops.length === 2 && stops[0].color === stops[1].color) return stops[0].color;
        const a = fill.angle * Math.PI / 180;
        const dx = Math.sin(a), dy = -Math.cos(a);
        const len = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
        const cx = x + w / 2, cy = y + h / 2;
        const grad = c.createLinearGradient(
            cx - dx * len / 2, cy - dy * len / 2,
            cx + dx * len / 2, cy + dy * len / 2
        );
        stops.forEach(s => grad.addColorStop(clamp(s.pos, 0, 1), s.color));
        return grad;
    }

    function cssFill(fill) {
        if (fill.stops.length === 2 && fill.stops[0].color === fill.stops[1].color) return fill.stops[0].color;
        return 'linear-gradient(' + fill.angle + 'deg, ' +
            fill.stops.map(s => s.color + ' ' + (s.pos * 100) + '%').join(', ') + ')';
    }

    function roundRect(c, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        c.beginPath();
        if (typeof c.roundRect === 'function') {
            c.roundRect(x, y, w, h, rr);
            return;
        }
        c.moveTo(x + rr, y);
        c.lineTo(x + w - rr, y);
        c.quadraticCurveTo(x + w, y, x + w, y + rr);
        c.lineTo(x + w, y + h - rr);
        c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
        c.lineTo(x + rr, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - rr);
        c.lineTo(x, y + rr);
        c.quadraticCurveTo(x, y, x + rr, y);
        c.closePath();
    }

    function font(weight, size) {
        return weight + ' ' + size + 'px ' + FONT;
    }

    const WORD_RE = /[0-9A-Za-z@#$%&'’*+\-./:=?^_~]/;

    function wrapLine(c, text, maxWidth) {
        const tokens = [];
        let buf = '';
        for (const ch of text) {
            if (WORD_RE.test(ch)) {
                buf += ch;
            } else {
                if (buf) { tokens.push(buf); buf = ''; }
                tokens.push(ch);
            }
        }
        if (buf) tokens.push(buf);

        const lines = [];
        let cur = '';
        const pushHardBreaks = () => {
            const chars = Array.from(cur);
            const fits = (from, to) => c.measureText(chars.slice(from, to).join('')).width <= maxWidth;
            let start = 0;
            while (start < chars.length - 1) {
                let end = start + 1;
                let step = 1;
                while (end + step <= chars.length && fits(start, end + step)) {
                    end += step;
                    step *= 2;
                }
                for (; step >= 1; step = Math.floor(step / 2)) {
                    if (end + step <= chars.length && fits(start, end + step)) end += step;
                }
                if (end >= chars.length) break;
                lines.push(chars.slice(start, end).join(''));
                start = end;
            }
            cur = chars.slice(start).join('');
        };

        for (const t of tokens) {
            if (t === ' ' && cur === '') continue;
            const test = cur + t;
            if (cur !== '' && c.measureText(test).width > maxWidth) {
                lines.push(cur.replace(/\s+$/, ''));
                cur = (t === ' ') ? '' : t;
                pushHardBreaks();
            } else {
                cur = test;
            }
        }
        if (cur !== '') { pushHardBreaks(); lines.push(cur); }
        return lines.length ? lines : [''];
    }

    function wrapText(c, text, maxWidth) {
        const out = [];
        text.split('\n').forEach(para => {
            wrapLine(c, para, maxWidth).forEach(l => out.push(l));
        });
        return out;
    }

    function drawText(c, text, x, centerY, opts) {
        c.font = opts.font;
        c.textBaseline = 'middle';
        c.textAlign = 'left';
        if (opts.outline) {
            c.lineWidth = 4;
            c.lineJoin = 'round';
            c.miterLimit = 2;
            c.strokeStyle = opts.outline;
            c.strokeText(text, x, centerY);
        }
        c.fillStyle = opts.fill;
        c.fillText(text, x, centerY);
    }

    function drawDefaultAvatar(c, x, y, size) {
        c.save();
        c.beginPath();
        c.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        c.closePath();
        c.clip();
        c.fillStyle = '#FFFFFF';
        c.fillRect(x, y, size, size);
        c.fillStyle = '#B4B4C2';
        c.beginPath();
        c.arc(x + size / 2, y + size * 0.38, size * 0.19, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.arc(x + size / 2, y + size * 0.92, size * 0.32, Math.PI, Math.PI * 2);
        c.fill();
        c.fillRect(x + size * 0.18, y + size * 0.92, size * 0.64, size * 0.2);
        c.restore();
    }

    function drawAvatar(c, x, y, size) {
        if (!avatarImage) { drawDefaultAvatar(c, x, y, size); return; }
        c.save();
        c.beginPath();
        c.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
        c.closePath();
        c.clip();
        c.fillStyle = '#FFFFFF';
        c.fillRect(x, y, size, size);
        const iw = avatarImage.naturalWidth || avatarImage.width;
        const ih = avatarImage.naturalHeight || avatarImage.height;
        if (iw && ih) {
            const ratio = Math.min(size / iw, size / ih);
            const dw = iw * ratio, dh = ih * ratio;
            c.drawImage(avatarImage, x + (size - dw) / 2, y + (size - dh) / 2, dw, dh);
        }
        c.restore();
    }

    const M = {
        avatar: 40,
        headPadX: 16,
        headPadY: 8,
        headGap: 8,
        contentPadX: 16,
        contentPadY: 8,
        headMinH: 20,
        amountGap: 5
    };

    function buildModel(s) {
        const style2 = s.style === '2';
        const pal = currentPalette(s);

        const nameSize = style2 ? 15 : 14;
        const amountSize = 15;
        const msgSize = 15;

        const nameFont = font(900, nameSize);
        const amountFont = font(400, amountSize);
        const msgFont = font(400, msgSize);

        const nameText = (s.name || '').trim() === '' ? '匿名' : s.name.trim();
        let amountText;
        const rawAmount = String(s.amount).trim();
        if (rawAmount !== '') {
            const n = Number(rawAmount);
            amountText = (s.comma && isFinite(n)) ? n.toLocaleString('en-US') : rawAmount;
        } else {
            amountText = s.comma ? (0).toLocaleString('en-US') : '0';
        }
        amountText = (s.currency || '') + amountText;

        const showName = s.showName;
        const showAmount = s.showAmount;
        const showAvatar = s.avatarMode !== 'none';
        const comment = s.comment.replace(/\r\n/g, '\n').replace(/\s+$/, '');
        const hasComment = comment.trim() !== '';

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        ctx.font = nameFont;
        const nameW = showName ? ctx.measureText(nameText).width : 0;
        ctx.font = amountFont;
        const amountW = showAmount ? ctx.measureText(amountText).width : 0;

        const headTextLeft = M.headPadX + (showAvatar ? M.avatar + M.headGap : 0);
        const headTextRightPad = (showAvatar ? M.headGap : 0) + M.headPadX;

        let headTextW;
        if (style2) {
            headTextW = nameW + ((showName && showAmount) ? M.amountGap : 0) + amountW;
        } else {
            headTextW = Math.max(nameW, amountW);
        }
        const headerNeeded = headTextLeft + headTextW + headTextRightPad;

        let cardW;
        if (s.autoWidth) {
            ctx.font = msgFont;
            let msgNeeded = 0;
            if (hasComment) {
                comment.split('\n').forEach(p => {
                    msgNeeded = Math.max(msgNeeded, ctx.measureText(p).width);
                });
                msgNeeded += M.contentPadX * 2;
            }
            cardW = Math.max(200, Math.ceil(Math.max(headerNeeded, msgNeeded)));
            cardW = Math.min(cardW, s.width);
        } else {
            cardW = s.width;
        }
        cardW = Math.max(200, Math.round(cardW));

        const nameLH = Math.round(nameSize * LH);
        const amountLH = Math.round(amountSize * LH);
        const msgLH = Math.round(msgSize * LH);

        let headInnerH;
        if (style2) {
            headInnerH = (showName || showAmount) ? Math.max(nameLH, amountLH) : 0;
        } else {
            headInnerH = (showName ? nameLH : 0) + (showAmount ? amountLH : 0);
        }
        const headBoxH = Math.max(M.headMinH, showAvatar ? M.avatar : 0, headInnerH);
        const headerH = headBoxH + M.headPadY * 2;

        let lines = [];
        let contentH = 0;
        if (hasComment) {
            ctx.font = msgFont;
            lines = wrapText(ctx, comment, cardW - M.contentPadX * 2);
            contentH = lines.length * msgLH + M.contentPadY * 2;
        }
        ctx.restore();

        return {
            style2, pal, cardW, headerH, contentH,
            cardH: headerH + contentH,
            nameFont, amountFont, msgFont,
            nameText, amountText, showName, showAmount, showAvatar,
            nameLH, amountLH, msgLH,
            headTextLeft, headInnerH, headBoxH, lines,
            outline: s.useOutline ? pal.outline : null,
            radius: s.radius
        };
    }

    function render(target, s, scale) {
        const m = buildModel(s);
        const pad = s.padding;
        const totalW = m.cardW + pad * 2;
        const totalH = m.cardH + pad * 2;

        target.width = Math.round(totalW * scale);
        target.height = Math.round(totalH * scale);
        target.style.width = totalW + 'px';

        const c = target.getContext('2d');
        c.setTransform(scale, 0, 0, scale, 0, 0);
        c.clearRect(0, 0, totalW, totalH);

        if (s.bgMode === 'color') {
            c.fillStyle = s.bgColor;
            c.fillRect(0, 0, totalW, totalH);
        }

        c.save();
        c.translate(pad, pad);

        roundRect(c, 0, 0, m.cardW, m.cardH, m.radius);
        c.save();
        c.clip();

        if (m.style2) {
            c.fillStyle = makeFill(c, m.pal.head, 0, 0, m.cardW, m.cardH);
            c.fillRect(0, 0, m.cardW, m.cardH);
        } else {
            c.fillStyle = makeFill(c, m.pal.head, 0, 0, m.cardW, m.headerH);
            c.fillRect(0, 0, m.cardW, m.headerH);
            if (m.contentH > 0) {
                c.fillStyle = makeFill(c, m.pal.body, 0, m.headerH, m.cardW, m.contentH);
                c.fillRect(0, m.headerH, m.cardW, m.contentH);
            }
        }

        const headTop = M.headPadY;
        if (m.showAvatar) {
            drawAvatar(c, M.headPadX, headTop + (m.headBoxH - M.avatar) / 2, M.avatar);
        }

        const innerTop = headTop + (m.headBoxH - m.headInnerH) / 2;
        const opts = { fill: m.pal.text, outline: m.outline };

        if (m.style2) {
            const centerY = innerTop + m.headInnerH / 2;
            let x = m.headTextLeft;
            if (m.showName) {
                drawText(c, m.nameText, x, centerY, Object.assign({ font: m.nameFont }, opts));
                c.font = m.nameFont;
                x += c.measureText(m.nameText).width + (m.showAmount ? M.amountGap : 0);
            }
            if (m.showAmount) {
                drawText(c, m.amountText, x, centerY, Object.assign({ font: m.amountFont }, opts));
            }
        } else {
            let y = innerTop;
            if (m.showName) {
                drawText(c, m.nameText, m.headTextLeft, y + m.nameLH / 2, Object.assign({ font: m.nameFont }, opts));
                y += m.nameLH;
            }
            if (m.showAmount) {
                drawText(c, m.amountText, m.headTextLeft, y + m.amountLH / 2, Object.assign({ font: m.amountFont }, opts));
            }
        }

        if (m.contentH > 0) {
            const bodyOpts = { fill: m.pal.text, outline: m.outline, font: m.msgFont };
            let y = m.headerH + M.contentPadY;
            m.lines.forEach(line => {
                drawText(c, line, M.contentPadX, y + m.msgLH / 2, bodyOpts);
                y += m.msgLH;
            });
        }

        c.restore();
        c.restore();
    }

    function paintSwatch(node, tier) {
        node.children[0].style.background = cssFill(tier.head);
        node.children[1].style.background = cssFill(tier.body);
    }

    let gridKey = '';

    function buildTierGrid(source, base) {
        const key = source + ':' + baseFor(source, base);
        if (key === gridKey) return;
        gridKey = key;
        const make = window.NekoUI.el;
        el('tierGrid').replaceChildren(...SOURCES[source].tiers.map((t) => {
            const swatch = make('span', { class: 'sc-swatch', 'aria-hidden': 'true' }, make('span'), make('span'));
            paintSwatch(swatch, t);
            return make('button', { class: 'sc-tier', type: 'button', 'data-key': t.key, onclick: () => pickTier(t) },
                swatch, make('span', { class: 'sc-tier-text' }, make('b', null, t.name), tierRange(t, source, base)));
        }));
    }

    function pickTier(t) {
        state.tierKey = t.key;
        el('fHead1').value = t.head.stops[0].color;
        el('fHead2').value = t.head.stops.at(-1).color;
        el('fBody1').value = t.body.stops[0].color;
        el('fBody2').value = t.body.stops.at(-1).color;
        update();
    }

    function paintForm(s) {
        el('autoBox').hidden = s.colorMode !== 'auto';
        el('tierBox').hidden = s.colorMode !== 'tier';
        el('customBox').hidden = s.colorMode !== 'custom';
        el('baseBox').hidden = !SOURCES[s.source].bases;
        el('avatarBox').hidden = s.avatarMode !== 'upload';
        el('bgColorBox').hidden = s.bgMode !== 'color';
        document.querySelectorAll('[data-body-color]').forEach((n) => { n.hidden = s.style === '2'; });
        document.querySelectorAll('#colorMode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === s.colorMode)));
        el('widthLabel').textContent = s.autoWidth ? '最大寬度（px）' : '卡片寬度（px）';
        el('widthHint').textContent = s.autoWidth ? '超過這個寬度就換行，最窄 200。' : '固定用這個寬度，最窄 200。';

        buildTierGrid(s.source, s.base);
        document.querySelectorAll('.sc-tier').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.key === s.tierKey)));

        const tier = autoTier(s.amount, s.source, s.base);
        paintSwatch(el('autoChip'), tier);
        el('autoText').textContent = tier.name + '（' + tierRange(tier, s.source, s.base) + '）';
        el('autoHint').textContent = s.source === 'youtube'
            ? '深色是標題底色，淺色是留言底色。台幣級距是美金的 15 倍。'
            : '門檻以新台幣為準。最低的藍色不會自動套用，要用請選「指定色階」。';
    }

    function paint() {
        render(canvas, state, Number(state.scale));
        el('metaSize').textContent = canvas.width + ' × ' + canvas.height + ' px';
        el('metaTier').textContent = '色階：' + currentPalette(state).name;
    }

    function update() {
        state = readForm();
        paintForm(state);
        paint();
        persist();
    }

    function show(next) {
        state = next;
        writeForm(state);
        paintForm(state);
        paint();
    }

    function persist() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, avatarMode: state.avatarMode === 'upload' ? 'default' : state.avatarMode }));
        } catch (e) {
            return;
        }
    }

    function restore() {
        let saved = null;
        try {
            saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        } catch (e) {
            saved = null;
        }
        const next = clean(saved);
        if (next.avatarMode === 'upload') next.avatarMode = 'default';
        return next;
    }

    function fileName() {
        const safe = (value, max) => Array.from(value.replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '_')).slice(0, max).join('');
        return 'superchat-' + (safe(state.name.trim(), 20) || '匿名') + '-' + (safe(state.amount, 20) || '0') + '.png';
    }

    function loadFonts(text) {
        const fonts = ['400 15px "Noto Sans TC"', '900 15px "Noto Sans TC"', '900 14px "Noto Sans TC"'];
        return Promise.race([
            Promise.all(fonts.map((f) => document.fonts.load(f, text).catch(() => null))),
            new Promise((resolve) => { setTimeout(resolve, 5000); })
        ]);
    }

    async function makeImage() {
        const s = { ...state };
        await loadFonts(s.name + s.amount + s.currency + s.comment + '匿名0123456789,');
        const off = document.createElement('canvas');
        render(off, s, Number(s.scale));
        const blob = await new Promise((resolve) => { off.toBlob(resolve, 'image/png'); });
        if (!blob) throw new Error('empty image');
        return blob;
    }

    async function busy(button, task, failed) {
        button.disabled = true;
        try {
            await task(button);
        } catch (e) {
            toast(failed, 'error');
        }
        button.disabled = false;
    }

    el('btnDownload').addEventListener('click', (e) => busy(e.currentTarget, async (button) => {
        const name = fileName();
        if (!await saveBlob(name, await makeImage())) return;
        celebrate(button);
        toast('已下載 ' + name);
    }, '圖片產生失敗，請把倍率或尺寸調小再試一次'));

    el('btnCopy').addEventListener('click', (e) => busy(e.currentTarget, async (button) => {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': await makeImage() })]);
        copied(button);
        toast('已複製圖片');
    }, '這個瀏覽器不能複製圖片，請改用下載'));

    function clearAvatar() {
        avatarImage = null;
        el('fAvatarFile').value = '';
    }

    el('btnReset').addEventListener('click', async () => {
        const ok = await confirm({ title: '重設所有設定？', message: '內容、顏色和尺寸都會改回預設值。', confirmLabel: '重設', danger: true });
        if (!ok) return;
        clearAvatar();
        show(clean(null));
        persist();
        toast('已重設');
    });

    el('fAvatarFile').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(url);
            if (state.avatarMode !== 'upload') return;
            avatarImage = img;
            paint();
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            toast('這張圖片讀不起來，請換一張', 'error');
        };
        img.src = url;
    });

    el('fAvatarMode').addEventListener('change', () => {
        if (el('fAvatarMode').value !== 'upload') clearAvatar();
    });
    el('fStyle').addEventListener('change', () => { el('fRadius').value = el('fStyle').value === '2' ? 12 : 4; });
    document.querySelectorAll('#colorMode button').forEach((b) => b.addEventListener('click', () => {
        state.colorMode = b.dataset.value;
        update();
    }));

    const main = document.querySelector('.tool-main');
    main.addEventListener('input', (e) => { if (e.target.type !== 'file') update(); });
    main.addEventListener('change', (e) => {
        if (e.target.type === 'file') return;
        update();
        for (const key of Object.keys(LIMITS)) {
            if (e.target === fieldOf(key)) e.target.value = state[key];
        }
    });

    show(restore());
    document.fonts.addEventListener('loadingdone', paint);
    loadFonts('匿名').then(paint);
})();
