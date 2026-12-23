(function () {
    'use strict';

    for (const template of document.querySelectorAll('template[shadowrootmode]')) {
        template.parentNode.attachShadow({ mode: 'open' }).append(template.content);
        template.remove();
    }

    const root = document.querySelector('#modals .design-sample').shadowRoot;
    let opener = null;

    function closeModal() {
        const shown = root.querySelector('.modal-backdrop.show');
        if (!shown) return;
        shown.classList.remove('show');
        document.body.style.overflow = '';
        opener.focus();
    }

    root.addEventListener('click', (e) => {
        const open = e.target.closest('[data-modal-open]');
        if (open) {
            const modal = root.getElementById(open.dataset.modalOpen);
            opener = open;
            modal.classList.add('show');
            document.body.style.overflow = 'hidden';
            modal.querySelector('[data-modal-close]').focus();
        } else if (e.target.matches('[data-modal]') || e.target.closest('[data-modal-close]')) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        const shown = root.querySelector('.modal-backdrop.show');
        if (!shown) return;
        if (e.key === 'Escape') closeModal();
        if (e.key !== 'Tab') return;
        const items = [...shown.querySelectorAll('button, input, select, textarea')];
        const last = e.shiftKey ? items[0] : items.at(-1);
        if (root.activeElement !== last) return;
        e.preventDefault();
        (e.shiftKey ? items.at(-1) : items[0]).focus();
    });

    const nav = document.querySelector('.design-nav');
    const links = [...nav.querySelectorAll('a')];
    const sections = links.map((a) => document.querySelector(a.getAttribute('href')));
    let current = -1;

    function paintNav() {
        const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        const passed = sections.filter((s) => s.getBoundingClientRect().top <= 120).length;
        const index = atEnd && window.scrollY > 0 ? links.length - 1 : Math.max(0, passed - 1);
        if (index === current) return;
        current = index;
        links.forEach((a, i) => {
            a.classList.toggle('active', i === index);
            if (i === index) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
        nav.scrollTo({ left: links[index].offsetLeft - nav.clientWidth / 2 + links[index].offsetWidth / 2 });
    }

    window.addEventListener('scroll', paintNav, { passive: true });
    paintNav();
})();
