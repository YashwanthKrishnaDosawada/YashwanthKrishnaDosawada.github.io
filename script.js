const menu = document.querySelector('.menu');
const nav = menu.closest('nav');
const compact = matchMedia('(max-width: 62rem)');
const header = document.querySelector('.header');
const sections = [...document.querySelectorAll('main section')];
const links = document.querySelectorAll('.nav-link');

function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
}

function resizeMenu() {
    menu.hidden = !compact.matches;
    setMenu(false);
}

resizeMenu();
compact.addEventListener('change', resizeMenu);
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
        setMenu(false);
        menu.focus();
    }
});
document.addEventListener('focusin', event => {
    if (!nav.contains(event.target)) setMenu(false);
});
document.addEventListener('click', event => {
    if (!nav.contains(event.target) || event.target.closest('a')) setMenu(false);
    for (const item of document.querySelectorAll('details[open]')) {
        if (!item.contains(event.target)) item.open = false;
    }
});

// Group each level separately so opening a nested role keeps its parent open.
document.querySelectorAll('.accordion').forEach((group, index) => {
    for (const item of group.children) item.setAttribute('name', 'group-' + index);
});

function markSection() {
    const threshold = header.offsetHeight + Math.min(130, innerHeight / 4);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const current = atEnd ? sections.at(-1) :
        sections.findLast(section => section.getBoundingClientRect().top <= threshold);
    for (const link of links) {
        if (link.hash === '#' + current?.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    }
}
window.addEventListener('scroll', markSection, { passive: true });
window.addEventListener('resize', markSection);
markSection();

const photos = document.querySelector('.gallery-scroll');
const previous = document.querySelector('.left');
const next = document.querySelector('.right');

function moveGallery(direction) {
    const step = photos.children[1].offsetLeft - photos.children[0].offsetLeft;
    photos.scrollBy({ left: direction * step });
}

function updateGallery() {
    previous.setAttribute('aria-disabled', String(photos.scrollLeft <= 1));
    next.setAttribute('aria-disabled', String(photos.scrollLeft + photos.clientWidth >= photos.scrollWidth - 1));
}

previous.addEventListener('click', () => moveGallery(-1));
next.addEventListener('click', () => moveGallery(1));
photos.addEventListener('scroll', updateGallery);
window.addEventListener('resize', updateGallery);
updateGallery();

// Animate only newly encountered content. All elements start in their readable state.
if ('IntersectionObserver' in window) {
    const motion = matchMedia('(prefers-reduced-motion: no-preference)');
    const reveals = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting) continue;
            reveals.unobserve(target);
            if (motion.matches && !target.matches(':focus-within')) target.classList.add('scroll-reveal');
        }
    });

    const targets = document.querySelectorAll(
        '.section .eyebrow, .section h2, .about-text > p, blockquote, .stats, ' +
        '.container > .accordion > details, .skill-card, .gallery-container, .contact-info'
    );
    for (const target of targets) {
        if (target.getBoundingClientRect().top >= innerHeight) reveals.observe(target);
    }

    // Remove the animation after playback, including when preferences change mid-scroll.
    function finishReveal(event) {
        if (event.animationName === 'scroll-reveal') event.target.classList.remove('scroll-reveal');
    }
    document.addEventListener('animationend', finishReveal);
    document.addEventListener('animationcancel', finishReveal);
}
