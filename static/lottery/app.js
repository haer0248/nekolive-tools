(function () {
    'use strict';

    const { el, icon, emptyState, toast, confirm, saveText, pickFile, celebrate, leave, confetti, flip, reveal, rollCount, shake, slidePill } = window.NekoUI;
    const $ = (id) => document.getElementById(id);

    const LS_SESSIONS = 'lottery_sessions';
    const LS_ACTIVE = 'lottery_active_session';
    const LS_PAGE = 'lottery_current_page';
    const LS_DURATION = 'lottery_draw_duration';
    const LS_ANIMATION = 'lottery_draw_animation';

    const DEFAULT_BOTS = ['streamelements', 'nightbot', 'moobot', 'streamlabs', 'sery_bot'];
    const DEFAULT_MULTS = { t1: 1, t2: 5, t3: 10, gift: 1, prime: 1, founder: 1 };
    const MULT_LIMITS = { t1: [0, 0, 9999], t2: [0, 0, 9999], t3: [0, 0, 9999], gift: [1, 0, 99], prime: [1, 0, 99], founder: [1, 1, 99] };
    const TIERS = ['t1', 't2', 't3'];
    const TIER_KEYS = new Map([['層級一', 't1'], ['層級二', 't2'], ['層級三', 't3']]);
    const TIER_BADGES = { t1: 'badge', t2: 'badge badge-accent', t3: 'badge badge-warning' };
    const PAGE_SIZE = 50;
    const MAX_FILE_BYTES = 50 * 1024 * 1024;
    const MAX_QTY = 999;
    const MAX_SESSIONS = 1000;
    const MAX_RECORDS = 100000;
    const PREVIEW_ROWS = 100;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let state = null;
    let currentPage = 'home';
    let selectedPrizeId = null;
    let pendingImport = null;
    let draw = null;

    const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
    const list = (value) => (Array.isArray(value) ? value : []);
    const round2 = (value) => Math.round(value * 100) / 100;
    const count = (value) => value.toLocaleString('zh-TW');
    const today = () => new Date().toISOString().split('T')[0];

    function text(value, max = 200) {
        return typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, max) : '';
    }

    function limit(raw, fallback, min, max) {
        const value = parseFloat(raw);
        return Math.min(max, Math.max(min, Number.isFinite(value) ? value : fallback));
    }

    function whole(raw, fallback, min, max) {
        return Math.trunc(limit(raw, fallback, min, max));
    }

    function normTier(raw) {
        const value = text(raw).toLowerCase().replace(/\s/g, '');
        if (value === 'tier2' || value === '2' || value === '層級二') return '層級二';
        if (value === 'tier3' || value === '3' || value === '層級三') return '層級三';
        return '層級一';
    }

    function normSubscriber(raw) {
        if (!isObject(raw)) return null;
        const username = text(raw.username);
        if (!username) return null;
        const subscriber = {
            username,
            date: text(raw.date, 60),
            tier: normTier(raw.tier),
            tenure: whole(raw.tenure, 0, 0, 9999),
            streak: whole(raw.streak, 0, 0, 9999),
            subType: text(raw.subType, 60),
            founder: raw.founder === true ? 'Yes' : text(raw.founder, 20) || 'No',
            excluded: raw.excluded === true
        };
        if (Number.isFinite(parseFloat(raw.customMult))) subscriber.customMult = limit(raw.customMult, 0, 0, 1e9);
        return subscriber;
    }

    function normHistory(raw) {
        if (!isObject(raw)) return null;
        const username = text(raw.username);
        if (!username) return null;
        return {
            username,
            tier: normTier(raw.tier),
            subType: text(raw.subType, 60),
            founder: raw.founder === true ? 'Yes' : text(raw.founder, 20) || 'No',
            tickets: limit(raw.tickets, 0, 0, 1e12),
            pct: text(raw.pct, 12),
            prizeId: text(raw.prizeId) || null,
            prize: text(raw.prize) || null,
            time: text(raw.time, 60),
            session: text(raw.session)
        };
    }

    function normPrize(raw, index) {
        if (!isObject(raw)) return null;
        const name = text(raw.name);
        if (!name) return null;
        return { id: text(raw.id) || `p_${Date.now()}_${index}`, name, desc: text(raw.desc, 500), qty: whole(raw.qty, 1, 1, MAX_QTY) };
    }

    function normMults(raw) {
        const source = isObject(raw) ? raw : {};
        return Object.fromEntries(Object.entries(DEFAULT_MULTS).map(([key, fallback]) => [key, limit(source[key], fallback, 0, 1e6)]));
    }

    function normMonthBonus(raw) {
        const source = isObject(raw) ? raw : {};
        const tiers = isObject(source.tiers) ? source.tiers : {};
        return {
            enabled: source.enabled === true,
            basis: source.basis === 'streak' ? 'streak' : 'tenure',
            tiers: Object.fromEntries(TIERS.map((key) => {
                const tier = isObject(tiers[key]) ? tiers[key] : {};
                return [key, { every: whole(tier.every, 6, 0, 120), step: round2(limit(tier.step, 0.5, 0, 99)), max: round2(limit(tier.max, 20, 1, 99)) }];
            }))
        };
    }

    function normSession(raw, defaultBots) {
        const source = isObject(raw) ? raw : {};
        const bots = Array.isArray(source.botNames) ? source.botNames.map((name) => text(name).toLowerCase()).filter(Boolean) : defaultBots;
        return {
            name: text(source.name, 100) || '未命名場次',
            subscribers: list(source.subscribers).map(normSubscriber).filter(Boolean),
            history: list(source.history).map(normHistory).filter(Boolean),
            prizes: list(source.prizes).map(normPrize).filter(Boolean),
            mults: normMults(source.mults),
            recurringOnly: source.recurringOnly === true,
            excludeWinners: source.excludeWinners === true,
            monthBonus: normMonthBonus(source.monthBonus),
            botNames: [...new Set(bots)],
            updatedAt: limit(source.updatedAt, Date.now(), 0, 8.64e15)
        };
    }

    function readSessions() {
        try {
            const parsed = JSON.parse(localStorage.getItem(LS_SESSIONS));
            return isObject(parsed) ? Object.fromEntries(Object.entries(parsed).filter(([, session]) => isObject(session))) : {};
        } catch (e) {
            return {};
        }
    }

    function writeSessions(sessions) {
        try {
            localStorage.setItem(LS_SESSIONS, JSON.stringify(sessions));
            return true;
        } catch (e) {
            toast('儲存失敗，瀏覽器的儲存空間可能滿了，請先匯出備份', 'error');
            return false;
        }
    }

    function remember(key, value) {
        try {
            localStorage.setItem(key, value);
        } catch (e) {
            return;
        }
    }

    function recall(key) {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    }

    function newId(prefix, taken) {
        let id = prefix + Date.now();
        while (Object.hasOwn(taken, id)) id += '_';
        return id;
    }

    function sessionIds(sessions) {
        return Object.keys(sessions).sort((a, b) => (Number(sessions[b].updatedAt) || 0) - (Number(sessions[a].updatedAt) || 0));
    }

    function saveSession() {
        const { id, ...data } = state;
        const sessions = readSessions();
        sessions[id] = { ...data, updatedAt: Date.now() };
        if (writeSessions(sessions)) remember(LS_ACTIVE, id);
    }

    function useSession(id, data) {
        cancelDraw();
        state = { id, ...data };
        selectedPrizeId = null;
        listTable.reset();
        overrideTable.reset();
        paintIdleStage();
    }

    function loadSession(id) {
        const sessions = readSessions();
        if (!id || !Object.hasOwn(sessions, id)) return false;
        useSession(id, normSession(sessions[id], []));
        return true;
    }

    function openNewSession(name) {
        useSession(newId('session_', readSessions()), normSession({ name }, DEFAULT_BOTS));
        saveSession();
    }

    function openAnySession() {
        const ids = sessionIds(readSessions());
        if (!ids.length || !loadSession(ids[0])) openNewSession('預設場次');
    }

    function commit() {
        saveSession();
        refresh();
    }

    // 資料先存好，畫面上的那一列收起來之後再重畫。
    function commitRemoval(row) {
        leave(row, () => {
            saveSession();
            refresh();
        });
    }

    function isFounder(person) {
        return ['true', 'yes', '1'].includes(person.founder.toLowerCase());
    }

    function tierBase(person) {
        return state.mults[TIER_KEYS.get(person.tier)];
    }

    function typeMult(person) {
        const type = person.subType.toLowerCase();
        if (type === 'gift') return state.recurringOnly ? 0 : state.mults.gift;
        return type === 'prime' ? state.mults.prime : 1;
    }

    function calcMonthMult(config, months) {
        if (config.every <= 0 || config.step <= 0) return 1;
        return round2(Math.min(config.max, 1 + Math.floor(months / config.every) * config.step));
    }

    function monthMult(person) {
        const bonus = state.monthBonus;
        if (!bonus.enabled) return 1;
        return calcMonthMult(bonus.tiers[TIER_KEYS.get(person.tier)], bonus.basis === 'streak' ? person.streak : person.tenure);
    }

    function getTickets(person) {
        if (person.excluded || state.botNames.includes(person.username.toLowerCase())) return 0;
        const base = person.customMult !== undefined ? person.customMult : tierBase(person);
        return Math.max(0, round2(base * monthMult(person) * typeMult(person) * (isFounder(person) ? state.mults.founder : 1)));
    }

    function winnerNames() {
        return new Set(state.history.map((entry) => entry.username.toLowerCase()));
    }

    function prizeRemaining(prize) {
        return Math.max(0, prize.qty - state.history.filter((entry) => entry.prizeId === prize.id).length);
    }

    function selectedPrize() {
        return state.prizes.find((prize) => prize.id === selectedPrizeId) || null;
    }

    function tierBadge(tier) {
        return el('span', { class: TIER_BADGES[TIER_KEYS.get(tier)] }, tier);
    }

    function typeName(type) {
        const names = { gift: '贈禮訂閱', prime: 'Prime 訂閱', recurring: '自主訂閱', paid: '自主訂閱' };
        const key = type.toLowerCase();
        return Object.hasOwn(names, key) ? names[key] : type;
    }

    function personBadges(person) {
        return [
            tierBadge(person.tier),
            person.subType ? el('span', { class: 'badge' }, typeName(person.subType)) : null,
            isFounder(person) ? el('span', { class: 'badge badge-success' }, '創建者') : null
        ];
    }

    function stats(target, items) {
        if (!target.children.length) target.append(...items.map(([label]) => el('div', null, el('div', { class: 'stat-label' }, label), el('div', { class: 'stat-value num' }))));
        items.forEach(([, value], i) => rollCount(target.children[i].lastChild, count(value)));
    }

    function pagedTable(prefix, row) {
        const search = $(prefix + '-search');
        const hint = $(prefix + '-hint');
        const body = $(prefix + '-body');
        const pager = $(prefix + '-pager');
        let page = 1;
        let timer = 0;

        function go(next) {
            page = next;
            render();
            search.scrollIntoView({ block: 'nearest' });
        }

        function render() {
            const keyword = search.value.trim().toLowerCase();
            const people = keyword ? state.subscribers.filter((person) => person.username.toLowerCase().includes(keyword)) : state.subscribers;
            const pages = Math.max(1, Math.ceil(people.length / PAGE_SIZE));
            page = Math.min(Math.max(1, page), pages);
            const start = (page - 1) * PAGE_SIZE;

            hint.textContent = keyword ? `找到 ${count(people.length)} 人` : `共 ${count(people.length)} 人`;
            body.replaceChildren(...people.slice(start, start + PAGE_SIZE).map(row));
            if (!people.length) body.append(el('tr', null, el('td', { colspan: 9 }, '找不到這個帳號')));

            pager.hidden = pages <= 1;
            const button = (label, target, props) => el('button', { class: 'btn btn-sm', type: 'button', onclick: () => go(target), ...props }, label);
            const numbers = [];
            for (let p = 1; p <= pages; p++) {
                if (p === 1 || p === pages || Math.abs(p - page) <= 2) numbers.push(button(String(p), p, p === page ? { class: 'btn btn-sm btn-primary', 'aria-current': 'page' } : {}));
                else if (Math.abs(p - page) === 3) numbers.push(el('span', { 'aria-hidden': 'true' }, '…'));
            }
            pager.replaceChildren(
                button(icon('chevron-left'), page - 1, { disabled: page <= 1, 'aria-label': '上一頁' }),
                ...numbers,
                button(icon('chevron-right'), page + 1, { disabled: page >= pages, 'aria-label': '下一頁' }));
        }

        search.addEventListener('input', () => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                page = 1;
                render();
            }, 200);
        });

        return {
            render,
            reset() {
                clearTimeout(timer);
                page = 1;
                search.value = '';
            }
        };
    }

    // 打的數字超出範圍，被改掉的時候搖一下。
    function shakeIfChanged(input, value) {
        if (input.value.trim() !== '' && Number(input.value) !== Number(value)) shake(input);
    }

    function ticketInput(person, onDone) {
        return el('input', {
            type: 'number',
            class: 'num-input',
            min: 0,
            max: 9999,
            step: 1,
            value: person.customMult === undefined ? '' : person.customMult,
            placeholder: tierBase(person),
            'aria-label': `${person.username} 的票數`,
            onchange: (e) => {
                if (e.target.value.trim() === '') delete person.customMult;
                else person.customMult = whole(e.target.value, 0, 0, 9999);
                shakeIfChanged(e.target, person.customMult);
                e.target.value = person.customMult === undefined ? '' : person.customMult;
                saveSession();
                onDone();
            }
        });
    }

    function excludeButton(person, row) {
        return el('button', {
            class: 'btn btn-sm' + (person.excluded ? '' : ' btn-ghost danger-text'),
            type: 'button',
            'aria-label': `${person.excluded ? '恢復' : '排除'} ${person.username}`,
            onclick: (e) => {
                person.excluded = !person.excluded;
                saveSession();
                const next = row(person);
                e.target.closest('tr').replaceWith(next);
                next.querySelector('button').focus();
                renderListStats();
            }
        }, person.excluded ? '恢復' : '排除');
    }

    function listRow(person) {
        return el('tr', { class: person.excluded ? 'is-excluded' : null },
            el('td', { class: 'user-name' }, person.username),
            el('td', null, tierBadge(person.tier)),
            el('td', null, typeName(person.subType)),
            el('td', { class: 'num' }, person.tenure),
            el('td', { class: 'num' }, person.streak),
            el('td', null, isFounder(person) ? '是' : '-'),
            el('td', { class: 'num' }, person.date || '-'),
            el('td', null, ticketInput(person, renderListStats)),
            el('td', { class: 'text-right' }, excludeButton(person, listRow)));
    }

    function overrideRow(person) {
        const total = el('td', { class: 'num ticket-total' }, count(getTickets(person)));
        const bonus = monthMult(person);
        return el('tr', { class: person.excluded ? 'is-excluded' : null },
            el('td', { class: 'user-name' }, person.username),
            el('td', null, tierBadge(person.tier)),
            el('td', null, typeName(person.subType)),
            el('td', null, isFounder(person) ? '是' : '-'),
            el('td', { class: 'num' }, bonus > 1 ? '×' + bonus : '-'),
            el('td', null, ticketInput(person, () => {
                rollCount(total, count(getTickets(person)));
            })),
            total,
            el('td', { class: 'text-right' }, excludeButton(person, overrideRow)));
    }

    const listTable = pagedTable('list', listRow);
    const overrideTable = pagedTable('override', overrideRow);

    function renderListStats() {
        const people = state.subscribers;
        const inTier = (tier) => people.filter((person) => person.tier === tier).length;
        stats($('list-stats'), [
            ['訂閱者', people.length],
            ['層級一', inTier('層級一')],
            ['層級二', inTier('層級二')],
            ['層級三', inTier('層級三')],
            ['創建者', people.filter(isFounder).length],
            ['總票數', round2(people.reduce((sum, person) => sum + getTickets(person), 0))]
        ]);
    }

    function renderList() {
        const has = state.subscribers.length > 0;
        $('list-empty').hidden = has;
        $('list-content').hidden = !has;
        $('clear-list').hidden = !has;
        if (!has) return;
        renderListStats();
        listTable.render();
    }

    function renderBots() {
        $('bot-count').textContent = `${state.botNames.length} 個`;
        $('bot-list').replaceChildren(...state.botNames.map((name) => el('span', { class: 'badge bot-chip' }, name,
            el('button', {
                class: 'btn btn-ghost btn-icon',
                type: 'button',
                title: '移除',
                'aria-label': `移除 ${name}`,
                onclick: (e) => {
                    state.botNames = state.botNames.filter((other) => other !== name);
                    commitRemoval(e.currentTarget.closest('.bot-chip'));
                }
            }, icon('x-lg')))));
    }

    function renderMonthPreview() {
        for (const key of TIERS) {
            const config = state.monthBonus.tiers[key];
            const target = $(`month-${key}-preview`);
            if (config.every <= 0 || config.step <= 0 || config.max <= 1) {
                target.textContent = '不加成';
                continue;
            }
            const samples = [12, 24, 36].map((months) => `${months} 個月 ×${calcMonthMult(config, months)}`);
            const capMonths = Math.ceil(Math.round((config.max - 1) / config.step * 1e6) / 1e6) * config.every;
            target.textContent = `${samples.join('、')}，滿 ${count(capMonths)} 個月到上限，最多 ${count(round2(state.mults[key] * config.max))} 票`;
        }
    }

    function renderSettings() {
        $('recurring-only').checked = state.recurringOnly;
        for (const key of Object.keys(DEFAULT_MULTS)) $('mult-' + key).value = state.mults[key];
        $('mult-gift').disabled = state.recurringOnly;
        $('month-enabled').checked = state.monthBonus.enabled;
        $('month-fields').disabled = !state.monthBonus.enabled;
        $('month-basis').value = state.monthBonus.basis;
        for (const key of TIERS) {
            for (const field of ['every', 'step', 'max']) $(`month-${key}-${field}`).value = state.monthBonus.tiers[key][field];
        }
        renderMonthPreview();
        renderBots();
        const has = state.subscribers.length > 0;
        $('override-empty').hidden = has;
        $('override-content').hidden = !has;
        if (has) overrideTable.render();
    }

    function renderPrizes() {
        $('clear-prizes').hidden = !state.prizes.length;
        if (!state.prizes.length) {
            $('prize-list').replaceChildren(emptyState('目前還沒有獎品', '在上面新增後，抽獎時就能選。'));
            return;
        }
        const move = (prize, step) => {
            const index = state.prizes.indexOf(prize);
            if (index < 0) return;
            state.prizes.splice(index, 1);
            state.prizes.splice(index + step, 0, prize);
            flip($('prize-list'), commit);
        };
        const small = (name, label, props) => el('button', { class: 'btn btn-ghost btn-icon btn-sm', type: 'button', title: label, 'aria-label': label, ...props }, icon(name));
        $('prize-list').replaceChildren(...state.prizes.map((prize, i) => el('div', { class: 'row-item', 'data-key': prize.id },
            el('span', { class: 'row-rank num' }, i + 1),
            el('div', { class: 'row-text' },
                el('strong', null, prize.name),
                el('span', null, `剩 ${prizeRemaining(prize)}／${prize.qty} 份`, prize.desc ? `，${prize.desc}` : '')),
            el('div', { class: 'btn-row' },
                small('arrow-up', `${prize.name} 往上移`, { disabled: i === 0, onclick: () => move(prize, -1) }),
                small('arrow-down', `${prize.name} 往下移`, { disabled: i === state.prizes.length - 1, onclick: () => move(prize, 1) }),
                small('trash', `刪除 ${prize.name}`, {
                    class: 'btn btn-ghost btn-icon btn-sm danger-text',
                    onclick: (e) => {
                        state.prizes = state.prizes.filter((other) => other !== prize);
                        if (selectedPrizeId === prize.id) selectedPrizeId = null;
                        commitRemoval(e.currentTarget.closest('.row-item'));
                    }
                })))));
    }

    function historyRows() {
        if (!state.history.length) return [emptyState('目前還沒有中獎紀錄', '抽獎後就會出現在這裡。')];
        return state.history.map((entry, i) => el('div', { class: 'row-item' },
            el('span', { class: 'row-rank num' }, i + 1),
            el('div', { class: 'row-text' },
                el('strong', null, entry.username),
                el('span', null, [entry.tier, typeName(entry.subType), `${count(entry.tickets)} 票`, `機率 ${entry.pct}%`].filter(Boolean).join('・'))),
            el('div', { class: 'row-aside' },
                entry.prize ? el('span', { class: 'badge badge-accent' }, entry.prize) : null,
                el('span', { class: 'num' }, entry.time))));
    }

    function renderHistory() {
        for (const id of ['history-list', 'draw-history']) $(id).replaceChildren(...historyRows());
        for (const id of ['history-count', 'draw-history-count']) $(id).textContent = `${count(state.history.length)} 筆`;
        for (const button of document.querySelectorAll('[data-clear-history]')) button.hidden = !state.history.length;
    }

    function renderDraw() {
        const pool = state.subscribers.filter((person) => !person.excluded);
        $('draw-empty').hidden = pool.length > 0;
        $('draw-content').hidden = !pool.length;
        $('exclude-winners').checked = state.excludeWinners;

        const prize = selectedPrize();
        $('prize-label').textContent = prize ? `${prize.name}（剩 ${prizeRemaining(prize)} 份）` : '選擇獎品';
        $('draw-summary').textContent = `${getDuration()} 秒，動畫${getAnimation() ? '開啟' : '關閉'}`;
        renderHistory();
        if (!pool.length) return;

        const winners = winnerNames();
        const entries = pool
            .filter((person) => !state.excludeWinners || !winners.has(person.username.toLowerCase()))
            .map((person) => ({ person, tickets: getTickets(person) }));
        const total = round2(entries.reduce((sum, entry) => sum + entry.tickets, 0));
        stats($('draw-stats'), [
            ['可參加', entries.filter((entry) => entry.tickets > 0).length],
            ['已排除', state.subscribers.length - pool.length],
            ['已中獎', winners.size],
            ['總票數', total]
        ]);

        const top = entries.filter((entry) => entry.tickets > 0).sort((a, b) => b.tickets - a.tickets).slice(0, 15);
        $('pool-list').replaceChildren(...(top.length ? top.map(({ person, tickets }) => el('div', { class: 'pool-item' },
            el('div', { class: 'pool-head' },
                tierBadge(person.tier),
                el('span', { class: 'user-name' }, person.username),
                el('span', { class: 'num' }, `${count(tickets)} 票・${(tickets / total * 100).toFixed(1)}%`)),
            el('div', { class: 'pool-bar' }, el('div', { style: { width: `${tickets / top[0].tickets * 100}%` } })))) : [emptyState('目前還沒有可以抽的人', '所有人的票數都是 0，或都中過獎了。')]));
    }

    function renderSessions() {
        const sessions = readSessions();
        $('session-list').replaceChildren(...sessionIds(sessions).map((id) => {
            const session = sessions[id];
            const name = text(session.name, 100) || '未命名場次';
            const active = id === state.id;
            return el('div', { class: 'row-item' },
                el('div', { class: 'row-text' },
                    el('strong', null, name),
                    el('span', null, `${count(list(session.subscribers).length)} 位訂閱者，${count(list(session.history).length)} 筆中獎紀錄`)),
                el('div', { class: 'btn-row' },
                    active ? el('span', { class: 'badge badge-accent' }, '目前場次') : el('button', {
                        class: 'btn btn-sm',
                        type: 'button',
                        'aria-label': `切換到 ${name}`,
                        onclick: () => {
                            if (!loadSession(id)) return;
                            commit();
                            toast(`已切換到「${state.name}」`);
                        }
                    }, '切換'),
                    el('button', { class: 'btn btn-ghost btn-icon btn-sm danger-text', type: 'button', title: '刪除', 'aria-label': `刪除 ${name}`, onclick: (e) => removeSession(id, name, e.currentTarget.closest('.row-item')) }, icon('trash'))));
        }));
    }

    async function removeSession(id, name, row) {
        if (!await confirm({ title: `刪除「${name}」？`, message: '名單、獎品和中獎紀錄會一起刪除，無法復原。', confirmLabel: '刪除', danger: true })) return;
        const sessions = readSessions();
        delete sessions[id];
        if (!writeSessions(sessions)) return;
        if (state.id === id) {
            openAnySession();
            saveSession();
        }
        toast('已刪除場次');
        leave(row, refresh);
    }

    function renderTransfer() {
        const sessions = readSessions();
        const select = $('export-session');
        const wanted = Object.hasOwn(sessions, select.value) ? select.value : state.id;
        select.replaceChildren(...sessionIds(sessions).map((id) => el('option', { value: id }, (text(sessions[id].name, 100) || '未命名場次') + (id === state.id ? '（目前場次）' : ''))));
        select.value = wanted;
        renderExportSummary();
    }

    function renderExportSummary() {
        const sessions = readSessions();
        const id = $('export-session').value;
        if (!Object.hasOwn(sessions, id)) return;
        const session = sessions[id];
        const updated = new Date(limit(session.updatedAt, 0, 0, 8.64e15));
        $('export-summary').textContent = `${count(list(session.subscribers).length)} 位訂閱者、${count(list(session.history).length)} 筆中獎紀錄、${count(list(session.prizes).length)} 項獎品` + (session.updatedAt ? `，${updated.toLocaleString('zh-TW', { hour12: false })} 更新` : '');
    }

    const RENDERERS = new Map([
        ['home', () => {}],
        ['sessions', renderSessions],
        ['import', renderList],
        ['settings', renderSettings],
        ['prizes', renderPrizes],
        ['draw', renderDraw],
        ['history', renderHistory],
        ['transfer', renderTransfer]
    ]);

    function refresh() {
        $('session-name').textContent = state.name;
        RENDERERS.get(currentPage)();
    }

    function showPage(page) {
        if (!RENDERERS.has(page)) return;
        const moved = page !== currentPage;
        currentPage = page;
        remember(LS_PAGE, page);
        for (const section of document.querySelectorAll('[data-page]')) {
            section.hidden = section.dataset.page !== page;
            if (moved && !section.hidden) reveal(section);
        }
        const nav = document.querySelector('.lottery-nav');
        const before = nav.querySelector('.active')?.getBoundingClientRect();
        for (const tab of document.querySelectorAll('.lottery-nav [data-goto]')) {
            const active = tab.dataset.goto === page;
            tab.classList.toggle('active', active);
            if (active) tab.setAttribute('aria-current', 'page');
            else tab.removeAttribute('aria-current');
        }
        const active = nav.querySelector('.active');
        nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
        if (moved) slidePill(nav, before, active);
        if (page !== 'transfer') cancelImport();
        refresh();
    }

    function parseCsvLine(line) {
        const cells = [];
        let cell = '';
        let quoted = false;
        for (let i = 0; i < line.length; i++) {
            const char = line[i];
            if (char === '"') {
                if (quoted && line[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else quoted = !quoted;
            } else if (char === ',' && !quoted) {
                cells.push(cell.trim());
                cell = '';
            } else cell += char;
        }
        cells.push(cell.trim());
        return cells;
    }

    function parseCsv(raw) {
        const lines = raw.split(/\r\n|\r|\n/).filter((line) => line.trim());
        if (lines.length < 2) return { error: '至少要有標題列和一列資料' };
        if (lines.length > MAX_RECORDS) return { error: `一次最多匯入 ${count(MAX_RECORDS)} 列` };
        const headers = parseCsvLine(lines[0]).map((header) => header.toLowerCase());
        const find = (...names) => {
            for (const name of names) {
                const index = headers.findIndex((header) => header.includes(name));
                if (index >= 0) return index;
            }
            return -1;
        };
        const columns = {
            username: find('username'),
            date: find('subscribe date', 'date'),
            tier: find('current tier', 'tier'),
            tenure: find('tenure'),
            streak: find('streak'),
            subType: find('sub type', 'subtype', 'type'),
            founder: find('founder')
        };
        if (columns.username < 0) return { error: '找不到 Username 欄位，第一列要是標題' };
        const people = lines.slice(1).map((line) => {
            const cells = parseCsvLine(line);
            const person = Object.fromEntries(Object.entries(columns).map(([key, index]) => [key, cells[index] || '']));
            return normSubscriber({ ...person, subType: person.subType || 'Paid' });
        }).filter(Boolean);
        return people.length ? { people } : { error: '沒有找到任何帳號' };
    }

    function parseBulk(raw, subType) {
        return raw.split(/\r\n|\r|\n/).map((line) => {
            const [username, tier, months] = line.split(',').map((part) => part.trim());
            const tenure = whole(months, 1, 0, 9999);
            return normSubscriber({ username, date: today(), tier: tier || 'Tier1', tenure, streak: tenure, subType, founder: 'No' });
        }).filter(Boolean);
    }

    async function askDuplicate(existing, incoming, rest) {
        const name = 'duplicate-choice';
        const option = (value, label, person) => el('label', { class: 'choice' },
            el('input', { type: 'radio', name, value, checked: value === 'existing' }),
            el('span', { class: 'choice-text' }, el('strong', null, label), person ? el('span', null, `${person.tier}・${typeName(person.subType)}・累計 ${person.tenure} 個月・連續 ${person.streak} 個月${person.date ? '・' + person.date : ''}`) : null));
        const all = el('input', { type: 'checkbox' });
        const body = el('div', { class: 'choice-list' },
            option('existing', '保留原本的', existing),
            option('incoming', '換成新的', incoming),
            option('both', `兩筆都留，新的改名為 ${incoming.username}_new`),
            rest ? el('label', { class: 'check-row' }, all, `其餘 ${count(rest)} 筆重複也這樣處理`) : null);
        const ok = await confirm({ title: '帳號重複', message: `「${existing.username}」出現不只一次，要留哪一筆？`, body, confirmLabel: '確定', cancelLabel: '取消匯入' });
        return ok ? { choice: body.querySelector(`input[name="${name}"]:checked`).value, all: all.checked } : null;
    }

    async function mergePeople(base, incoming) {
        const people = [...base];
        const index = new Map(people.map((person, i) => [person.username.toLowerCase(), i]));
        const add = (person) => {
            index.set(person.username.toLowerCase(), people.length);
            people.push(person);
        };
        const suffixes = new Map();
        const freeName = (name) => {
            const base = name.slice(0, 180) + '_new';
            let n = suffixes.get(base) || 1;
            let username = n > 1 ? base + n : base;
            while (index.has(username.toLowerCase())) username = base + ++n;
            suffixes.set(base, n + 1);
            return username;
        };
        const seen = new Set(index.keys());
        let rest = incoming.filter((person) => seen.size === seen.add(person.username.toLowerCase()).size).length;
        let forAll = null;
        for (const person of incoming) {
            const key = person.username.toLowerCase();
            if (!index.has(key)) {
                add(person);
                continue;
            }
            const at = index.get(key);
            rest--;
            const answer = forAll || await askDuplicate(people[at], person, rest);
            if (!answer) return null;
            if (answer.all) forAll = answer;
            if (answer.choice === 'incoming') people[at] = person;
            else if (answer.choice === 'both') add({ ...person, username: freeName(person.username) });
        }
        return people;
    }

    async function importPeople(incoming, append) {
        if (!append && state.subscribers.length) {
            const ok = await confirm({ title: '取代目前的名單？', message: `目前名單裡的 ${count(state.subscribers.length)} 人會被換掉，包含自訂票數和排除設定。想保留的話請改用附加。`, confirmLabel: '取代名單', danger: true });
            if (!ok) return false;
        }
        const people = await mergePeople(append ? state.subscribers : [], incoming);
        if (!people) return false;
        cancelDraw();
        state.subscribers = people;
        listTable.reset();
        overrideTable.reset();
        commit();
        toast(`已匯入，名單共 ${count(people.length)} 人`);
        return true;
    }

    async function importCsv(append, button) {
        const message = $('csv-message');
        const { people, error } = parseCsv($('csv-input').value);
        message.textContent = error || '';
        if (error) shake($('csv-input'));
        else if (await importPeople(people, append)) celebrate(button);
    }

    async function importBulk(append, button) {
        const people = parseBulk($('bulk-input').value, $('bulk-type').value);
        $('bulk-message').textContent = people.length ? '' : '請先輸入帳號';
        if (!people.length) shake($('bulk-input'));
        else if (await importPeople(people, append)) celebrate(button);
    }

    function addSingle(button) {
        const input = $('manual-username');
        const tenure = whole($('manual-months').value, 1, 0, 999);
        const person = normSubscriber({ username: input.value, date: today(), tier: $('manual-tier').value, tenure, streak: tenure, subType: $('manual-type').value, founder: 'No' });
        if (!person) {
            toast('請輸入帳號', 'warning');
            shake(input);
            input.focus();
            return;
        }
        if (state.subscribers.some((other) => other.username.toLowerCase() === person.username.toLowerCase())) {
            toast(`「${person.username}」已經在名單裡`, 'warning');
            shake(input);
            return;
        }
        state.subscribers.push(person);
        commit();
        input.value = '';
        input.focus();
        celebrate(button);
        toast(`已新增 ${person.username}`);
    }

    function getDuration() {
        return whole(recall(LS_DURATION), 3, 1, 60);
    }

    function getAnimation() {
        const saved = recall(LS_ANIMATION);
        return saved === null ? !reducedMotion.matches : saved === 'on';
    }

    async function openDrawSettings() {
        const animation = el('input', { type: 'checkbox', role: 'switch', checked: getAnimation(), onchange: () => remember(LS_ANIMATION, animation.checked ? 'on' : 'off') });
        const seconds = el('input', { type: 'number', id: 'draw-seconds', class: 'num-input', min: 1, max: 60, value: getDuration(), oninput: () => setSeconds(seconds.value, true) });
        const presets = [2, 3, 5, 10].map((value) => el('button', { class: 'page-tab', type: 'button', onclick: () => setSeconds(value) }, `${value} 秒`));
        function setSeconds(value, typing) {
            const next = whole(value, 3, 1, 60);
            remember(LS_DURATION, next);
            if (!typing) seconds.value = next;
            presets.forEach((preset) => preset.setAttribute('aria-pressed', String(preset.textContent === `${next} 秒`)));
        }
        setSeconds(getDuration());
        await confirm({
            title: '動畫設定',
            body: el('div', { class: 'dialog-fields' },
                el('label', { class: 'switch-row' }, '名字滾動和彩帶', animation),
                el('div', null,
                    el('label', { class: 'form-label', for: 'draw-seconds' }, '幾秒後開獎'),
                    el('div', { class: 'input-row' }, seconds, '秒'),
                    el('div', { class: 'page-tabs', role: 'group', 'aria-label': '常用秒數' }, presets))),
            confirmLabel: '完成',
            cancelLabel: null
        });
        renderDraw();
    }

    async function pickPrize() {
        if (!state.prizes.length) {
            toast('還沒有獎品，請先到「獎品」新增', 'warning');
            shake($('prize-pick'));
            return;
        }
        const option = (value, label, note, disabled) => el('label', { class: 'choice' },
            el('input', { type: 'radio', name: 'prize-choice', value, disabled, checked: value === (selectedPrizeId || '') }),
            el('span', { class: 'choice-text' }, el('strong', null, label), note ? el('span', null, note) : null));
        const body = el('div', { class: 'choice-list' },
            option('', '不指定獎品', '抽出 1 位'),
            state.prizes.map((prize) => {
                const remaining = prizeRemaining(prize);
                return option(prize.id, prize.name, [remaining ? `剩 ${remaining}／${prize.qty} 份，一次抽出 ${remaining} 位` : '已經送完', prize.desc].filter(Boolean).join('・'), remaining <= 0);
            }));
        if (!await confirm({ title: '選擇獎品', body, confirmLabel: '確定' })) return;
        const picked = body.querySelector('input:checked');
        selectedPrizeId = picked && picked.value ? picked.value : null;
        renderDraw();
    }

    function random() {
        return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    }

    function pickWeighted(entries) {
        const total = entries.reduce((sum, entry) => sum + entry.tickets, 0);
        let point = random() * total;
        for (const entry of entries) {
            point -= entry.tickets;
            if (point < 0) return entry;
        }
        return entries[entries.length - 1];
    }

    function drawWinners({ entries, amount, unique }) {
        const winners = [];
        let left = entries;
        while (winners.length < amount && left.length) {
            const picked = pickWeighted(left);
            winners.push(picked);
            if (unique) left = left.filter((entry) => entry.person.username.toLowerCase() !== picked.person.username.toLowerCase());
        }
        return winners;
    }

    function shuffle(items) {
        for (let i = items.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [items[i], items[j]] = [items[j], items[i]];
        }
        return items;
    }

    function paintIdleStage() {
        $('draw-stage').replaceChildren(el('p', { class: 'stage-note' }, '按下「開始抽獎」'));
        $('draw-result').textContent = '';
    }

    function paintDrawButtons() {
        $('draw-start').hidden = !!draw;
        $('draw-stop').hidden = !draw;
    }

    function startDraw() {
        if (draw) return;
        const winners = state.excludeWinners ? winnerNames() : new Set();
        const entries = state.subscribers
            .filter((person) => !winners.has(person.username.toLowerCase()))
            .map((person) => ({ person, tickets: getTickets(person) }))
            .filter((entry) => entry.tickets > 0);
        if (!entries.length) {
            toast('沒有可以抽的人', 'warning');
            shake($('draw-stage'));
            return;
        }
        const prize = selectedPrize();
        const animated = getAnimation();
        const names = shuffle(entries.map((entry) => entry.person.username));
        const rolling = el('div', { class: animated ? 'roll-name' : 'stage-note' }, animated ? names[0] : '抽獎進行中…');
        const endsAt = performance.now() + getDuration() * 1000;
        let step = 0;

        $('draw-stage').replaceChildren(rolling);
        $('draw-result').textContent = '';
        draw = { entries, prize, amount: prize ? Math.max(1, prizeRemaining(prize)) : 1, unique: state.excludeWinners, timer: 0, startedAt: performance.now() };
        const tick = () => {
            const left = endsAt - performance.now();
            if (left <= 0) {
                finishDraw();
                return;
            }
            $('draw-countdown').textContent = `${Math.ceil(left / 1000)} 秒`;
            if (animated) rolling.textContent = names[step++ % names.length];
        };
        draw.timer = setInterval(tick, 80);
        tick();
        paintDrawButtons();
        $('draw-stop').focus();
    }

    function cancelDraw() {
        if (!draw) return;
        clearInterval(draw.timer);
        draw = null;
        paintDrawButtons();
        paintIdleStage();
    }

    function finishDraw() {
        const { entries, prize, timer } = draw;
        clearInterval(timer);
        const total = entries.reduce((sum, entry) => sum + entry.tickets, 0);
        const winners = drawWinners(draw);
        const focused = document.activeElement === $('draw-stop');
        draw = null;
        paintDrawButtons();
        if (focused) $('draw-start').focus();

        const chance = ({ tickets }) => (tickets / total * 100).toFixed(2);
        const first = state.history.length + 1;
        const time = new Date().toLocaleString();
        for (const winner of winners) {
            const { person, tickets } = winner;
            state.history.push({
                username: person.username,
                tier: person.tier,
                subType: person.subType,
                founder: person.founder,
                tickets,
                pct: chance(winner),
                prizeId: prize ? prize.id : null,
                prize: prize ? prize.name : null,
                time,
                session: state.name
            });
        }

        const prizeBadge = prize ? el('span', { class: 'badge badge-accent' }, prize.name) : null;
        const stage = $('draw-stage');
        if (winners.length === 1) {
            const [winner] = winners;
            stage.replaceChildren(el('div', { class: 'winner' },
                el('p', { class: 'stage-note' }, '恭喜中獎'),
                el('div', { class: 'winner-name' }, winner.person.username),
                el('div', { class: 'winner-badges' }, personBadges(winner.person), prizeBadge),
                el('p', { class: 'stage-note' }, `${count(winner.tickets)} 票，中獎機率 ${chance(winner)}%`)));
        } else {
            stage.replaceChildren(el('div', { class: 'winner' },
                el('p', { class: 'stage-note' }, `恭喜這 ${winners.length} 位中獎`),
                prizeBadge,
                el('ol', { class: 'winner-list', start: first }, winners.map(({ person }, i) => el('li', null,
                    el('span', { class: 'row-rank num' }, first + i),
                    el('span', { class: 'winner-list-name' }, person.username),
                    el('span', { class: 'winner-badges' }, personBadges(person)))))));
        }
        $('draw-result').textContent = `中獎：${winners.map((winner) => winner.person.username).join('、')}`;
        if (getAnimation()) dropConfetti(stage);

        const usedUp = prize && !prizeRemaining(prize);
        if (usedUp && selectedPrizeId === prize.id) selectedPrizeId = null;
        commit();
        if (usedUp) toast(`「${prize.name}」已經送完`, 'info');
    }

    function dropConfetti(stage) {
        const colors = ['--accent', '--accent-warm', '--success-fg', '--warning-fg', '--danger-solid'];
        const pieces = Array.from({ length: 160 }, (_, i) => {
            const angle = random() * Math.PI * 2;
            const speed = random() * 700 + 350;
            const node = el('i', { class: 'confetti', 'aria-hidden': 'true', style: { background: `var(${colors[i % colors.length]})` } });
            stage.append(node);
            return { node, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 450 };
        });
        const started = performance.now();
        const frame = (now) => {
            const t = Math.max(0, now - started) / 1000;
            if (t > 3 || !stage.contains(pieces[0].node)) {
                pieces.forEach((piece) => piece.node.remove());
                return;
            }
            for (const { node, vx, vy } of pieces) node.style.transform = `translate(${vx * t}px, ${vy * t + 900 * t * t}px)`;
            requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    }

    async function clearHistory() {
        if (!await confirm({ title: '清除中獎紀錄？', message: '這個場次的中獎紀錄會全部刪除，獎品數量也會重新計算，無法復原。', confirmLabel: '清除', danger: true })) return;
        cancelDraw();
        state.history = [];
        paintIdleStage();
        commit();
        toast('已清除中獎紀錄');
    }

    function addPrize(button) {
        const name = text($('prize-name').value);
        if (!name) {
            toast('請輸入獎品名稱', 'warning');
            shake($('prize-name'));
            $('prize-name').focus();
            return;
        }
        const taken = Object.fromEntries(state.prizes.map((prize) => [prize.id, true]));
        state.prizes.push({ id: newId('p_', taken), name, desc: text($('prize-desc').value, 500), qty: whole($('prize-qty').value, 1, 1, MAX_QTY) });
        $('prize-name').value = '';
        $('prize-desc').value = '';
        $('prize-qty').value = '1';
        $('prize-name').focus();
        commit();
        celebrate(button);
        toast(`已新增「${name}」`);
    }

    async function exportJson(payload, filename) {
        const safeName = filename.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
        try {
            if (await saveText(safeName, JSON.stringify(payload, null, 2), { label: 'JSON 檔案', extensions: ['json'] })) toast('已匯出');
        } catch (e) {
            toast('匯出失敗，請再試一次', 'error');
        }
    }

    function exportSession() {
        const sessions = readSessions();
        const id = $('export-session').value;
        if (!Object.hasOwn(sessions, id)) return undefined;
        const session = sessions[id];
        return exportJson({ _type: 'lottery_session_export', _version: 1, exportedAt: new Date().toISOString(), session: { id, ...session } }, `抽獎場次_${text(session.name, 100) || id}_${today()}.json`);
    }

    function exportAll() {
        return exportJson({ _type: 'lottery_all_sessions_export', _version: 1, exportedAt: new Date().toISOString(), sessions: readSessions() }, `抽獎全部場次_${today()}.json`);
    }

    async function readFile(file, extension) {
        if (!file) return null;
        if (!file.name.toLowerCase().endsWith(extension)) {
            toast(`請選 ${extension} 檔案`, 'error');
            return null;
        }
        if (file.size > MAX_FILE_BYTES) {
            toast('檔案太大', 'error');
            return null;
        }
        return file.text().catch(() => {
            toast('讀不到這個檔案', 'error');
            return null;
        });
    }

    function readExport(raw) {
        let data = null;
        try {
            data = JSON.parse(raw);
        } catch (e) {
            return null;
        }
        if (!isObject(data)) return null;
        const raws = data._type === 'lottery_session_export' ? [data.session] : Object.values(isObject(data.sessions) ? data.sessions : {});
        const records = raws.reduce((sum, session) => sum + (isObject(session) ? list(session.subscribers).length + list(session.history).length + list(session.prizes).length : 0), 0);
        if (raws.length > MAX_SESSIONS || records > MAX_RECORDS) return { tooLarge: true };
        if (data._type === 'lottery_session_export' && isObject(data.session)) return [[text(data.session.id), normSession(data.session, DEFAULT_BOTS)]];
        if (data._type === 'lottery_all_sessions_export' && isObject(data.sessions)) {
            return Object.entries(data.sessions).filter(([, session]) => isObject(session)).map(([id, session]) => [id, normSession(session, [])]);
        }
        return null;
    }

    async function loadImport(file) {
        const raw = await readFile(file, '.json');
        if (raw === null) return;
        const sessions = readExport(raw);
        if (sessions && sessions.tooLarge) {
            toast(`檔案裡的資料太多，一次最多 ${count(MAX_SESSIONS)} 個場次、${count(MAX_RECORDS)} 筆資料`, 'error');
            return;
        }
        if (!sessions || !sessions.length) {
            toast('這不是抽獎工具匯出的檔案', 'error');
            return;
        }
        pendingImport = sessions;
        const names = new Set(Object.values(readSessions()).map((session) => session.name));
        $('import-file').textContent = file.name;
        const hidden = sessions.length - PREVIEW_ROWS;
        $('import-preview').replaceChildren(...sessions.slice(0, PREVIEW_ROWS).map(([, session]) => el('div', { class: 'row-item' },
            el('div', { class: 'row-text' },
                el('strong', null, session.name),
                el('span', null, `${count(session.subscribers.length)} 位訂閱者、${count(session.history.length)} 筆中獎紀錄、${count(session.prizes.length)} 項獎品`)),
            names.has(session.name) ? el('span', { class: 'badge badge-warning' }, '名稱重複') : el('span', { class: 'badge badge-success' }, '新場次'))),
            ...(hidden > 0 ? [el('div', { class: 'row-item' }, `還有 ${count(hidden)} 個場次`)] : []));
        $('import-conflict').hidden = !sessions.some(([, session]) => names.has(session.name));
        $('import-drop').hidden = true;
        $('import-review').hidden = false;
        $('import-confirm').focus();
    }

    function cancelImport() {
        pendingImport = null;
        $('import-drop').hidden = false;
        $('import-review').hidden = true;
    }

    function confirmImport() {
        if (!pendingImport) return;
        const mode = $('import-mode').value;
        const sessions = readSessions();
        // 只跟匯入前就有的場次比對，檔案裡同名的場次才不會互相蓋掉。
        const before = new Map(Object.entries(sessions).map(([key, session]) => [session.name, key]).reverse());
        const names = new Set(before.keys());
        let added = 0;
        let skipped = 0;
        for (const [id, session] of pendingImport) {
            const twin = before.get(session.name);
            if (twin && mode === 'skip') {
                skipped++;
                continue;
            }
            const usable = /^[\w-]{1,80}$/.test(id) && id !== '__proto__' && !Object.hasOwn(sessions, id);
            if (twin && mode === 'overwrite') {
                sessions[twin] = session;
                before.delete(session.name);
            } else {
                sessions[usable ? id : newId('imported_', sessions)] = names.has(session.name) ? { ...session, name: session.name + '_匯入' } : session;
                names.add(session.name);
            }
            added++;
        }
        cancelImport();
        if (!writeSessions(sessions)) return;
        if (!loadSession(state.id)) openAnySession();
        refresh();
        if (added) confetti($('import-drop'));
        toast(`已匯入 ${added} 個場次` + (skipped ? `，略過 ${skipped} 個` : ''));
    }

    async function clearEverything() {
        const ok = await confirm({ title: '清除所有場次？', message: '所有場次的名單、獎品和中獎紀錄都會刪除，無法復原。請輸入「清除全部」確認。', confirmLabel: '清除全部', danger: true, requireText: '清除全部' });
        if (!ok) return;
        localStorage.removeItem(LS_SESSIONS);
        localStorage.removeItem(LS_ACTIVE);
        openNewSession('預設場次');
        refresh();
        toast('已清除所有場次');
    }

    function onSubmit(id, handler) {
        $(id).addEventListener('submit', (e) => {
            e.preventDefault();
            handler(e.submitter);
        });
    }

    function onClick(id, handler) {
        $(id).addEventListener('click', handler);
    }

    function onChange(id, handler) {
        $(id).addEventListener('change', (e) => {
            const typed = e.target.type === 'number' ? e.target.value.trim() : '';
            handler(e.target);
            commit();
            if (typed && Number(typed) !== Number(e.target.value)) shake(e.target);
        });
    }

    for (const link of document.querySelectorAll('[data-goto]')) {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            showPage(link.dataset.goto);
        });
    }

    for (const tab of document.querySelectorAll('[data-import-tab]')) {
        tab.addEventListener('click', () => {
            for (const other of document.querySelectorAll('[data-import-tab]')) other.setAttribute('aria-pressed', String(other === tab));
            for (const panel of document.querySelectorAll('[data-import-panel]')) panel.hidden = panel.dataset.importPanel !== tab.dataset.importTab;
        });
    }

    onSubmit('session-form', (button) => {
        const name = text($('new-session').value, 100);
        if (!name) {
            toast('請輸入場次名稱', 'warning');
            shake($('new-session'));
            return;
        }
        openNewSession(name);
        $('new-session').value = '';
        refresh();
        celebrate(button);
        toast(`已建立「${name}」`);
    });

    onClick('csv-pick', async () => {
        const file = await pickFile('.csv,text/csv');
        const raw = await readFile(file, '.csv');
        if (raw === null) return;
        $('csv-input').value = raw;
        $('csv-file').textContent = file.name;
        $('csv-message').textContent = '';
    });
    onClick('csv-replace', (e) => importCsv(false, e.currentTarget));
    onClick('csv-append', (e) => importCsv(true, e.currentTarget));
    onSubmit('manual-form', addSingle);
    onClick('bulk-replace', (e) => importBulk(false, e.currentTarget));
    onClick('bulk-append', (e) => importBulk(true, e.currentTarget));
    onClick('clear-list', async () => {
        if (!await confirm({ title: '清空名單？', message: `名單裡的 ${count(state.subscribers.length)} 人會全部刪除，無法復原。`, confirmLabel: '清空', danger: true })) return;
        cancelDraw();
        state.subscribers = [];
        commit();
        toast('已清空名單');
    });

    onChange('recurring-only', (input) => {
        state.recurringOnly = input.checked;
    });
    for (const [key, [fallback, min, max]] of Object.entries(MULT_LIMITS)) {
        const parse = TIERS.includes(key) ? whole : limit;
        onChange('mult-' + key, (input) => {
            state.mults[key] = parse(input.value, fallback, min, max);
        });
    }
    onChange('month-enabled', (input) => {
        state.monthBonus.enabled = input.checked;
    });
    onChange('month-basis', (input) => {
        state.monthBonus.basis = input.value === 'streak' ? 'streak' : 'tenure';
    });
    for (const key of TIERS) {
        const config = () => state.monthBonus.tiers[key];
        onChange(`month-${key}-every`, (input) => {
            config().every = whole(input.value, 1, 1, 120);
        });
        onChange(`month-${key}-step`, (input) => {
            config().step = round2(limit(input.value, 0, 0, 99));
        });
        onChange(`month-${key}-max`, (input) => {
            config().max = round2(limit(input.value, 1, 1, 99));
        });
    }
    onSubmit('bot-form', (button) => {
        const input = $('bot-name');
        const name = text(input.value).toLowerCase();
        if (!name) {
            shake(input);
            input.focus();
            return;
        }
        if (state.botNames.includes(name)) {
            shake(input);
            toast(`「${name}」已經在清單裡`, 'warning');
            return;
        }
        state.botNames.push(name);
        input.value = '';
        commit();
        celebrate(button);
    });

    onSubmit('prize-form', addPrize);
    onClick('clear-prizes', async () => {
        if (!await confirm({ title: '清除所有獎品？', message: '中獎紀錄會留著。', confirmLabel: '清除', danger: true })) return;
        state.prizes = [];
        selectedPrizeId = null;
        commit();
        toast('已清除獎品');
    });

    onClick('draw-start', startDraw);
    // 兩顆按鈕在同一個位置：連按兩下、按住 Enter 都不能馬上開獎。
    onClick('draw-stop', () => draw && performance.now() - draw.startedAt > 500 && finishDraw());
    for (const id of ['draw-start', 'draw-stop']) $(id).addEventListener('keydown', (e) => e.repeat && e.preventDefault());
    onClick('prize-pick', pickPrize);
    onClick('draw-settings', openDrawSettings);
    onChange('exclude-winners', (input) => {
        state.excludeWinners = input.checked;
    });
    for (const button of document.querySelectorAll('[data-clear-history]')) button.addEventListener('click', clearHistory);

    $('export-session').addEventListener('change', renderExportSummary);
    onClick('export-one', exportSession);
    onClick('export-all', exportAll);
    onClick('import-drop', async () => loadImport(await pickFile()));
    onClick('import-confirm', confirmImport);
    onClick('import-cancel', cancelImport);
    onClick('clear-everything', clearEverything);

    const drop = $('import-drop');
    window.addEventListener('dragover', (e) => {
        if (![...e.dataTransfer.types].includes('Files')) return;
        e.preventDefault();
        drop.classList.toggle('is-over', drop.contains(e.target));
    });
    window.addEventListener('dragleave', () => drop.classList.remove('is-over'));
    window.addEventListener('drop', (e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        drop.classList.remove('is-over');
        if (drop.contains(e.target)) loadImport(e.dataTransfer.files[0]);
    });

    if (!loadSession(recall(LS_ACTIVE))) openAnySession();
    paintDrawButtons();
    showPage(RENDERERS.has(recall(LS_PAGE)) ? recall(LS_PAGE) : 'home');
})();
