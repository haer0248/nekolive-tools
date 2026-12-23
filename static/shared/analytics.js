(function () {
    'use strict';

    const ID = 'G-E5D30J36L6';
    if (location.hostname !== 'tools.nekolive.net' || document.documentElement.classList.contains('is-obs')) return;
    // 網址裡有配對碼時不載入，配對碼等同密碼，不能送到別的網站。
    if (/[?&#]pair=/i.test(location.search + location.hash)) return;

    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }

    const page = location.origin + location.pathname;
    gtag('js', new Date());
    gtag('config', ID, { page_location: page, page_referrer: '' });

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(script);
})();
