(function () {
    'use strict';

    const { DEFAULTS, LABELS, normalize, fromParams, toParams, render } = NkClock;
    const is = (...styles) => (values) => styles.includes(values.style);

    function styleChoice(f) {
        const field = f.choice('style', '樣式', Object.entries(LABELS).map(([value, label]) => ({ value, label })));
        field.querySelector('.form-label').remove();
        return field;
    }

    NkTool.start({
        widgetId: 'clock',
        defaults: DEFAULTS,
        preview: { width: 800, height: 240 },
        normalize,
        fromParams: (params) => fromParams(params),
        toParams,
        render,

        form: (f) => [
            f.section('樣式', styleChoice(f)),
            f.sectionWhen(is('dateEmoji'), '日期＋時間',
                f.toggle('showWeek', '顯示星期'),
                f.tabs('weekLang', '星期語言', [
                    { value: 'en', label: 'English' },
                    { value: 'tw', label: '中文' },
                    { value: 'jp', label: '日本語' }
                ], { when: (v) => v.showWeek }),
                f.toggle('bg', '黑色底'),
                f.range('bgOpacity', '底色不透明度', { min: 0, max: 1, step: 0.05, when: (v) => v.bg })),
            f.sectionWhen(is('compactCard'), '日期卡片',
                f.grid(f.color('textColor', '文字顏色'), f.color('cardBorderColor', '邊框顏色'), f.number('cardBorderWidth', '邊框粗細', { min: 0, max: 20, unit: 'px' }))),
            f.sectionWhen(is('neon'), '霓虹',
                f.toggle('show12h', '12 小時制'),
                f.toggle('weekLong', '星期顯示全名'),
                f.grid(
                    f.select('neonLang', '星期語言', [
                        { value: 'en', label: 'English' },
                        { value: 'zh-TW', label: '中文' },
                        { value: 'ja-JP', label: '日本語' }
                    ]),
                    f.select('position', '畫面位置', [
                        { value: 'left-top', label: '左上' },
                        { value: 'left-bottom', label: '左下' },
                        { value: 'right-top', label: '右上' },
                        { value: 'right-bottom', label: '右下' }
                    ])),
                f.grid(f.color('textColor', '文字顏色'), f.color('neonGlowColor', '光暈顏色'))),
            f.section('字體與大小',
                f.grid(f.font('font', '字體', { placeholder: '樣式預設的字體' }), f.size('size', '大小', { hint: '100% 是原本的大小。' })))
        ]
    });
})();
