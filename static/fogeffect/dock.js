(function () {
    'use strict';

    const { el, icon } = window.NekoUI;
    const { LIMITS, DEFAULTS, clean } = window.FogEngine;
    const peers = 'BroadcastChannel' in window ? new BroadcastChannel('nekolive:fogeffect') : null;
    const fill = (alpha) => { if (peers) peers.postMessage({ type: 'fillMask', alpha }); };
    const range = (f, key, label, unit) => f.range(key, label, { min: LIMITS[key][0], max: LIMITS[key][1], unit });

    window.NkTool.start({
        widgetId: 'fogeffect',
        defaults: DEFAULTS,
        outputs: false,
        outputPage: '/fogeffect/',
        normalize: clean,
        render() { },

        form: (f) => [
            f.section('迷霧',
                el('div', { class: 'btn-row form-group' },
                    el('button', { class: 'btn', type: 'button', onclick: () => fill(1) }, icon('cloud-fog2'), '重新蓋滿霧'),
                    el('button', { class: 'btn', type: 'button', onclick: () => fill(0) }, icon('eraser'), '全部擦掉')),
                f.note('擦拭只會同步到同一個瀏覽器。要控制 OBS，請把這一頁加到 OBS 的「自訂瀏覽器停駐視窗」，或在 OBS 對來源按「互動」直接擦。')),
            f.section('設定',
                range(f, 'size', '筆刷範圍', ' px'),
                range(f, 'hardness', '硬度', '%'),
                range(f, 'density', '濃度', '%'),
                range(f, 'direction', '飄移方向', '°'),
                range(f, 'speed', '飄移速度', ''),
                f.tabs('recover', '自動恢復', [{ value: 0, label: '無' }, { value: 1, label: '慢' }, { value: 2, label: '中' }, { value: 3, label: '快' }],
                    { hint: '擦開的地方會慢慢起霧，正在擦的時候會先暫停。' }))
        ]
    });

    const stage = document.querySelector('.stage');
    if (stage) stage.classList.add('is-interactive');
})();
