(function () {
    'use strict';

    const params = new URLSearchParams(location.search);
    const keys = document.currentScript.dataset.keys.split(' ');
    if (params.get('obs') !== '0' && keys.some((key) => params.has(key))) document.documentElement.classList.add('is-obs');
})();
