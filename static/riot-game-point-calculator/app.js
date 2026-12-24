(function () {
    'use strict';

    const { el, emptyState, rollCount } = window.NekoUI;
    const MAX_TARGET = 1000000;
    const GAMES = [
        {
            key: 'lol',
            name: '英雄聯盟',
            unit: '聯盟幣',
            placeholder: '例如 20100',
            packs: [[90, 380], [150, 660], [300, 1380], [750, 3500], [1490, 7050], [2500, 12150], [6800, 33500], [12050, 60200]]
        },
        {
            key: 'valorant',
            name: '特戰英豪',
            unit: '特務幣',
            placeholder: '例如 20000',
            packs: [[150, 460], [300, 930], [500, 1600], [1000, 3300], [1490, 5050], [3000, 10600]]
        }
    ].map((game) => ({ ...game, packs: game.packs.map(([nt, coins]) => ({ nt, coins })) }));

    const fmt = (n) => n.toLocaleString('en-US');

    function solve(packs, need, fewest) {
        const upper = need + Math.max(...packs.map((p) => p.coins)) - 1;
        const cost = new Float64Array(upper + 1).fill(Infinity);
        const count = new Float64Array(upper + 1).fill(Infinity);
        const choice = new Int8Array(upper + 1).fill(-1);
        cost[0] = 0;
        count[0] = 0;

        const better = (c, n, bestCost, bestCount) => (fewest
            ? n < bestCount || (n === bestCount && c < bestCost)
            : c < bestCost);

        for (let i = 1; i <= upper; i++) {
            for (let j = 0; j < packs.length; j++) {
                const from = i - packs[j].coins;
                if (from < 0 || cost[from] === Infinity) continue;
                if (better(cost[from] + packs[j].nt, count[from] + 1, cost[i], count[i])) {
                    cost[i] = cost[from] + packs[j].nt;
                    count[i] = count[from] + 1;
                    choice[i] = j;
                }
            }
        }

        let best = -1;
        let bestCost = Infinity;
        let bestCount = Infinity;
        for (let i = need; i <= upper; i++) {
            if (better(cost[i], count[i], bestCost, bestCount)) {
                best = i;
                bestCost = cost[i];
                bestCount = count[i];
            }
        }

        const purchases = [];
        for (let at = best; at > 0; at -= packs[choice[at]].coins) purchases.push(packs[choice[at]]);
        return { coins: best, purchases: purchases.sort((a, b) => b.nt - a.nt) };
    }

    function readTarget(input) {
        if (input.validity.badInput) return NaN;
        return input.value === '' ? null : Math.ceil(Number(input.value));
    }

    function buildPlan(game, result) {
        const bought = new Set();
        const summary = el('p', { class: 'plan-summary', role: 'status' });
        const coinsLeft = el('td', { class: 'text-right num' });
        const ntLeft = el('td', { class: 'text-right num' });
        const bold = (text) => el('b', null, text);

        function paint() {
            const left = result.purchases.filter((_, i) => !bought.has(i));
            const coins = left.reduce((sum, p) => sum + p.coins, 0);
            const nt = left.reduce((sum, p) => sum + p.nt, 0);
            rollCount(coinsLeft, fmt(coins));
            rollCount(ntLeft, fmt(nt));
            if (!left.length) {
                summary.replaceChildren('全部已購買完成');
                return;
            }
            summary.replaceChildren(
                ...(bought.size ? ['已購買 ', bold(fmt(bought.size)), ' 次，還要購買 '] : ['分開購買 ']),
                bold(fmt(left.length)), ' 次，花費 ', bold('NT$ ' + fmt(nt)), '，取得 ', bold(fmt(coins)), ' ' + game.unit);
        }

        const rows = result.purchases.map((pack, i) => {
            const check = el('input', { type: 'checkbox', 'aria-label': `第 ${i + 1} 次已購買：${fmt(pack.coins)} ${game.unit}，NT$ ${fmt(pack.nt)}` });
            const row = el('tr', null,
                el('td', { class: 'bought-col' }, el('label', null, check)),
                el('td', { class: 'text-right num' }, fmt(pack.coins)),
                el('td', { class: 'text-right num' }, fmt(pack.nt)));
            check.addEventListener('change', () => {
                if (check.checked) bought.add(i);
                else bought.delete(i);
                row.classList.toggle('is-bought', check.checked);
                paint();
            });
            return row;
        });

        paint();
        return [summary, el('div', { class: 'table-scroll' }, el('table', { class: 'plan-table' },
            el('thead', null, el('tr', null, el('th', { class: 'bought-col' }, '已買'), el('th', { class: 'text-right' }, game.unit), el('th', { class: 'text-right' }, 'NT$'))),
            el('tbody', null, rows),
            el('tfoot', null, el('tr', null, el('td', null, '剩下'), coinsLeft, ntLeft))))];
    }

    function buildGame(game) {
        const id = (name) => `${name}-${game.key}`;
        const target = el('input', { type: 'number', class: 'form-input', id: id('target'), min: 1, max: MAX_TARGET, step: 1, inputmode: 'numeric', placeholder: game.placeholder });
        const balance = el('input', { type: 'number', class: 'form-input', id: id('balance'), min: 0, step: 1, inputmode: 'numeric', value: '0' });
        const useBalance = el('input', { type: 'checkbox', role: 'switch', id: id('useBalance') });
        const minCount = el('input', { type: 'checkbox', role: 'switch', id: id('minCount') });
        const balanceBox = el('div', { class: 'form-group' }, el('label', { class: 'form-label', for: id('balance') }, `目前的${game.unit}餘額`), balance);
        const result = el('div', { class: 'result' });

        function render() {
            balanceBox.hidden = !useBalance.checked;
            const goal = readTarget(target);
            const valid = goal === null || (goal >= 1 && goal <= MAX_TARGET);
            target.setAttribute('aria-invalid', String(!valid));
            if (goal === null) {
                result.replaceChildren(emptyState('目前還沒有購買方案', `輸入想要的${game.unit}數量就會開始計算！`));
                return;
            }
            if (!valid) {
                result.replaceChildren(el('div', { class: 'message message-error', role: 'alert' }, `請輸入 1 到 ${fmt(MAX_TARGET)} 的${game.unit}數量`));
                return;
            }

            const owned = useBalance.checked ? Math.max(0, Math.floor(Number(balance.value) || 0)) : 0;
            const need = Math.max(0, goal - owned);
            if (need === 0) {
                result.replaceChildren(emptyState('餘額已足夠', '不需要購買。'));
                return;
            }

            const plan = solve(game.packs, need, minCount.checked);
            const extra = plan.coins - need;
            result.replaceChildren(
                ...(useBalance.checked ? [el('p', { class: 'form-help' }, `餘額 ${fmt(owned)}，還差 ${fmt(need)} ${game.unit}。`)] : []),
                ...buildPlan(game, plan));
            if (minCount.checked && extra > 0) {
                result.prepend(el('div', { class: 'callout warn' }, `購買次數最少的組合會多出 ${fmt(extra)} ${game.unit}，比需要的多 ${(extra / need * 100).toFixed(1)}%。`));
            }
        }

        for (const input of [target, balance]) input.addEventListener('input', render);
        for (const input of [useBalance, minCount]) input.addEventListener('change', render);
        balance.addEventListener('change', () => {
            if (!(Number(balance.value) >= 0) || balance.value === '') balance.value = 0;
        });
        render();

        return el('div', { class: 'game-layout' },
            el('div', null,
                el('section', { class: 'card game-form' },
                    el('div', { class: 'form-group' }, el('label', { class: 'form-label', for: id('target') }, `想要達到的${game.unit}數量`), target),
                    el('label', { class: 'switch-row' }, el('span', null, '扣掉帳號裡的餘額'), useBalance),
                    balanceBox,
                    el('label', { class: 'switch-row' }, el('span', null, '用最少的購買次數'), minCount)),
                el('section', null, el('h2', { class: 'section-title' }, '購買方案'), result)),
            el('section', null,
                el('h2', { class: 'side-title' }, '價格表'),
                el('table', null,
                    el('thead', null, el('tr', null, el('th', null, 'NT$'), el('th', { class: 'text-right' }, game.unit))),
                    el('tbody', null, [...game.packs].sort((a, b) => b.nt - a.nt).map((p) =>
                        el('tr', null, el('td', { class: 'num' }, fmt(p.nt)), el('td', { class: 'text-right num' }, fmt(p.coins))))))));
    }

    const panels = GAMES.map(buildGame);
    const tabs = GAMES.map((game, i) => el('button', { class: 'page-tab', type: 'button', onclick: () => select(i) }, `${game.name}｜${game.unit}`));

    function select(index) {
        panels.forEach((panel, i) => { panel.hidden = i !== index; });
        tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)));
    }

    document.getElementById('gameTabs').append(...tabs);
    document.getElementById('games').append(...panels);
    select(0);
})();
