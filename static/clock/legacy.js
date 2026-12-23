(function () {
    'use strict';

    const style = document.documentElement.dataset.clock;
    const params = new URLSearchParams(location.search);
    const config = NkClock.fromParams(params, style);

    if (NkTool.isObs) {
        NkClock.render(config);
        return;
    }
    if (!document.querySelector('.site-nav')) return;

    const { el, icon, copy } = NekoUI;
    const SIZE = { width: 800, height: 240 };
    const own = new URL(location.pathname, location.origin);
    for (const [key, value] of params) {
        if (key !== 'obs' && key !== 'preview') own.searchParams.append(key, value);
    }
    const withParam = (key) => {
        const url = new URL(own);
        url.searchParams.set(key, '1');
        return url.href;
    };
    const settings = new URL('/clock/', location.origin);
    for (const [key, value] of Object.entries(NkClock.toParams(config))) settings.searchParams.set(key, value);

    const frame = el('iframe', { title: '畫面預覽', tabindex: '-1', src: withParam('preview'), style: { width: SIZE.width + 'px', height: SIZE.height + 'px' } });
    const stage = el('div', { class: 'stage', style: { aspectRatio: `${SIZE.width} / ${SIZE.height}`, maxWidth: SIZE.width + 'px' } }, frame);
    new ResizeObserver(([entry]) => {
        frame.style.transform = `scale(${entry.contentRect.width / SIZE.width})`;
    }).observe(stage);

    const main = document.querySelector('.nk main');
    main.querySelector('.page-header').after(
        el('section', { class: 'section' }, stage),
        el('section', { class: 'section' },
            el('div', { class: 'btn-row' },
                el('a', { class: 'btn btn-primary', href: settings.href }, icon('sliders'), '到時鐘設定頁調整'),
                el('button', { class: 'btn', type: 'button', onclick: () => copy(withParam('obs')) }, icon('copy'), '複製這個畫面的 OBS 網址')),
            el('p', { class: 'form-help' }, '已經加在 OBS 裡的這個網址可以繼續用，畫面不會變。設定頁可以改顏色、字體和大小，改完 OBS 會馬上更新。')));

    const live = document.getElementById('unixLive');
    if (!live) return;
    const value = () => el('div', { class: 'stat-value num' });
    const unix = value();
    const date = value();
    const stat = (label, node) => el('div', null,
        el('div', { class: 'stat-label' }, label),
        node,
        el('button', { class: 'btn btn-sm', type: 'button', 'aria-label': '複製' + label, onclick: () => copy(node.textContent) }, icon('copy'), '複製'));
    live.append(stat('Unix 時間（秒）', unix), stat('日期時間', date));
    const tick = () => {
        const now = new Date();
        unix.textContent = NkClock.unixTime(now);
        date.textContent = NkClock.dateTime(now);
    };
    tick();
    setInterval(tick, 500);
})();
