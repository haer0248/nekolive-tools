(function () {
    'use strict';

    const WIDGET_ID = 'fogeffect';
    const PANEL_WIDTH = 300;
    const FIELDS = [
        { key: 'size', input: 'size', output: 'vSize' },
        { key: 'hardness', input: 'hard', output: 'vHard' },
        { key: 'density', input: 'density', output: 'vDensity' },
        { key: 'direction', input: 'dir', output: 'vDir' },
        { key: 'speed', input: 'speed', output: 'vSpeed' }
    ];

    if (window.NkTool.framedByOthers()) return;

    const $ = (id) => document.getElementById(id);
    const store = window.NekoStore;
    const isPreview = window.NkTool.isPreview;
    const askedForObs = new URLSearchParams(location.search).get('obs') === '1';
    const inObs = navigator.userAgent.includes('OBS') || askedForObs;
    const peers = 'BroadcastChannel' in window ? new BroadcastChannel('nekolive:fogeffect') : null;
    const recoverButtons = [...document.querySelectorAll('#recover button')];
    let settings = window.FogEngine.clean(null);
    let fog = null;

    const send = (type, data) => { if (peers) peers.postMessage({ ...data, type }); };

    try {
        fog = window.FogEngine.create($('stage'), { interactive: true, send });
    } catch (e) {
        if (!inObs) $('stage').replaceChildren(Object.assign(document.createElement('p'), { className: 'nk', textContent: '瀏覽器沒有開啟硬體加速，不能顯示迷霧。' }));
        return;
    }

    function apply(raw) {
        settings = window.FogEngine.clean(raw);
        fog.setSettings(settings);
        for (const field of FIELDS) {
            const output = $(field.output);
            $(field.input).value = settings[field.key];
            output.textContent = settings[field.key] + output.dataset.unit;
        }
        recoverButtons.forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.value) === settings.recover)));
    }

    if (peers) {
        peers.addEventListener('message', ({ data }) => {
            if (!data || typeof data !== 'object') return;
            if (data.type === 'settings') apply(data.settings);
            else fog.receive(data.type, data);
        });
    }

    window.NkTool.start({
        widgetId: WIDGET_ID,
        defaults: window.FogEngine.DEFAULTS,
        outputOnly: true,
        render(config) {
            apply(config);
            if (isPreview && window.parent !== window) send('settings', { settings });
        }
    });
    fog.requestMask();
    if (isPreview) {
        document.addEventListener('visibilitychange', () => { if (!document.hidden) fog.requestMask(); });
        return;
    }
    if (!inObs) document.body.classList.add('is-browser');

    const saved = new window.NekoSync(WIDGET_ID, {
        defaults: window.FogEngine.DEFAULTS,
        role: 'output',
        pairCode: store.urlPairCode() || store.storedPairCode()
    });

    function change(patch, commit) {
        apply({ ...settings, ...patch });
        send('settings', { settings });
        if (commit) saved.save(settings);
    }

    for (const field of FIELDS) {
        const input = $(field.input);
        input.addEventListener('input', () => change({ [field.key]: input.valueAsNumber }));
        input.addEventListener('change', () => change({ [field.key]: input.valueAsNumber }, true));
    }
    recoverButtons.forEach((b) => b.addEventListener('click', () => change({ recover: Number(b.dataset.value) }, true)));
    $('reset').addEventListener('click', () => fog.fill(1));
    $('clear').addEventListener('click', () => fog.fill(0));
    $('dockLink').hidden = inObs;

    const panel = $('panel');
    const header = $('panelHeader');
    const showButton = $('showPanel');
    let grab = null;
    let ctrlDown = false;

    function paintShowButton() {
        showButton.hidden = !(panel.hidden && ctrlDown);
    }

    function togglePanel(visible) {
        panel.hidden = !visible;
        paintShowButton();
    }

    function setCtrl(down) {
        if (ctrlDown === down) return;
        ctrlDown = down;
        paintShowButton();
    }

    header.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button')) return;
        const box = panel.getBoundingClientRect();
        grab = { x: e.clientX - box.left, y: e.clientY - box.top };
        panel.style.right = 'auto';
        panel.style.left = box.left + 'px';
        panel.style.top = box.top + 'px';
        header.setPointerCapture(e.pointerId);
    });
    header.addEventListener('pointermove', (e) => {
        if (!grab) return;
        panel.style.left = Math.max(0, Math.min(window.innerWidth - 40, e.clientX - grab.x)) + 'px';
        panel.style.top = Math.max(0, Math.min(window.innerHeight - 30, e.clientY - grab.y)) + 'px';
    });
    for (const name of ['pointerup', 'pointercancel']) header.addEventListener(name, () => { grab = null; });

    $('hidePanel').addEventListener('click', () => togglePanel(false));
    showButton.addEventListener('click', () => togglePanel(true));
    window.addEventListener('keydown', (e) => { if (e.key === 'Control') setCtrl(true); });
    window.addEventListener('keyup', (e) => { if (e.key === 'Control') setCtrl(false); });
    window.addEventListener('blur', () => setCtrl(false));

    new ResizeObserver(([entry]) => {
        if (entry.contentRect.width) panel.style.setProperty('--ui-scale', Math.max(0.6, Math.min(3, entry.contentRect.width / PANEL_WIDTH)));
    }).observe(panel);

    togglePanel(!askedForObs);
})();
