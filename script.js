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
        // Keep the scroll range stable above the reader.
        if (cinematic && !item.closest('section').classList.contains('showing')) continue;
        if (!item.contains(event.target)) item.open = false;
    }
});

// Group each level separately so opening a nested role keeps its parent open.
document.querySelectorAll('.accordion').forEach((group, index) => {
    for (const item of group.children) item.setAttribute('name', 'group-' + index);
});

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

// The native document supplies the scroll distance. Short scenes are fixed;
// only content taller than the frame needs a continuous animation.
const cinema = matchMedia('(min-height: 580px) and (prefers-reduced-motion: no-preference)');
const hero = sections[0];
const stage = hero.querySelector('.stage');
const work = document.querySelector('.work');
const display = work.querySelector('.display');
const projects = [...work.querySelectorAll('details')];
const art = work.querySelectorAll('.art');
const counter = display.querySelector('span');
const frames = sections.slice(1).map(section => section.querySelector('.container'));
let active = -1;
let currentProject = -1;
let pending = false;
let cinematic = false;
let span = 0;
let wipes = [];

function showProject(index) {
    if (currentProject === index) return;
    currentProject = index;
    art.forEach((item, i) => item.classList.toggle('active', i === index));
    counter.textContent = String(index + 1).padStart(2, '0') + ' / 05';
}

// Only explicit interaction changes the project. Scrolling under a stationary
// pointer must not restart the project animation or override an open entry.
projects.forEach((project, index) => {
    project.addEventListener('pointermove', event => {
        if (event.pointerType === 'mouse' && !work.querySelector('details[open]')) showProject(index);
    });
    project.addEventListener('focusin', () => showProject(index));
    project.addEventListener('toggle', () => {
        if (project.open) showProject(index);
    });
});
showProject(0);

function selectScene(index) {
    if (index === active) return;
    if (cinematic && active >= 0) {
        const left = 'inset(-10% 100% -10% 0)';
        const right = 'inset(-10% 0 -10% 100%)';
        const full = 'inset(-10% 0)';
        const timing = { duration: 300, easing: 'cubic-bezier(.22,.61,.36,1)' };
        const outgoing = sections[active].firstElementChild;
        const incoming = sections[index].firstElementChild;
        for (const wipe of wipes) wipe.cancel();
        wipes = [
            outgoing.animate({clipPath:[full, index > active ? right : left], opacity:[1, .65]}, timing),
            incoming.animate({clipPath:[index > active ? left : right, full], opacity:[.65, 1]}, timing)
        ];
    }
    active = index;
    sections.forEach((section, i) => section.classList.toggle('showing', i === index));
    for (const link of links) {
        if (link.hash === '#' + sections[index].id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    }
}

// Separate forward and reverse thresholds absorb small reversals at the end
// of a gesture. No wheel interception, forced snapping or follow-up scroll.
function updateScene() {
    pending = false;
    const inset = header.offsetHeight;
    const view = cinematic ? span : innerHeight - inset;
    const center = inset + (cinematic ? view / 2 : Math.min(130, view / 4));
    const margin = cinematic ? Math.min(25, view * .055) : 0;
    const bounds = sections.map(section => section.getBoundingClientRect());
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    if (atEnd) selectScene(sections.length - 1);
    else if (active < 0 || bounds[active].bottom < center - margin || bounds[active].top > center + margin) {
        selectScene(Math.max(0, bounds.findLastIndex(rect => rect.top <= center)));
    }

}

function queueScroll() {
    if (!pending) requestAnimationFrame(updateScene);
    pending = true;
}

function measure() {
    if (cinematic) {
        const view = stage.offsetHeight;
        // Only the space for a transition plus the actual overflow needs scrolling.
        span = Math.round(view * .46);
        document.querySelector('main').style.setProperty('--span', span + 'px');
        const sizes = frames.map(frame => {
            const height = frame.offsetHeight;
            const expandable = frame.querySelector('.accordion');
            const padding = expandable ? Math.round(view * .048) : Math.max(18, Math.min(44, (view - height) / 2));
            const excess = Math.max(0, height + 2 * padding - view);
            const inset = excess || expandable ? padding : (view - height) / 2;
            const item = frame.querySelector('.display, .wafer');
            const top = item ? item.parentElement.getBoundingClientRect().top - frame.getBoundingClientRect().top : 0;
            const start = Math.max(0, top + inset - (compact.matches ? 0 : 60));
            const pin = item && (item === display || !compact.matches) &&
                item.offsetHeight < view * .85 && excess > start + 1;
            return {section:frame.parentElement, inset, excess, item, start, pin};
        });
        const current = sections[active];
        const before = current?.offsetHeight;
        for (const {section, inset, excess, item, start, pin} of sizes) {
            section.style.setProperty('--length', (section === sections.at(-1) ? view : span) + excess + 'px');
            section.style.setProperty('--inset', inset + 'px');
            section.style.setProperty('--excess', excess + 'px');
            section.classList.toggle('long', excess > 0);
            if (item) {
                item.style.setProperty('--start', start + 'px');
                item.style.setProperty('--travel', Math.max(0, excess - start) + 'px');
                item.classList.toggle('tracking', Boolean(pin));
            }
        }
        // Collapsing a long entry should not skip to the following scene.
        if (current && before > current.offsetHeight) {
            const limit = current.offsetTop + current.offsetHeight - span - header.offsetHeight;
            if (scrollY > limit) scrollTo({top:limit, behavior:'instant'});
        }
    }
    updateScene();
}

function setMode() {
    cinematic = cinema.matches && CSS.supports('animation-range: contain') && CSS.supports('view-timeline: --scene block');
    document.body.classList.toggle('cinema', cinematic);
    hero.classList.toggle('enhanced', cinematic);
    if (!cinematic) wipes.forEach(wipe => wipe.cancel());
    measure();
}
// A reload of the landing URL replays the intro. Direct section links and
// history traversal keep their own destinations.
if (!location.hash && performance.getEntriesByType('navigation')[0]?.type === 'reload') {
    history.scrollRestoration = 'manual';
    window.scrollTo({top:0, behavior:'instant'});
    window.addEventListener('pageshow', () => requestAnimationFrame(() => {
        history.scrollRestoration = 'auto';
    }), {once:true});
}
setMode();
cinema.addEventListener('change', setMode);
window.addEventListener('scroll', queueScroll, {passive:true});
window.addEventListener('resize', measure);
const observer = new ResizeObserver(measure);
frames.forEach(frame => observer.observe(frame));

// Fixed frames remain in document order for screen readers and Tab navigation.
document.addEventListener('focusin', event => {
    if (!cinematic || !event.target.matches(':focus-visible')) return;
    const section = event.target.closest('section');
    if (!section || event.target === section) return;
    const index = sections.indexOf(section);
    if (index !== active) {
        const edge = index > active ? 0 : Math.max(0, section.offsetHeight - span);
        scrollTo({top:section.offsetTop - header.offsetHeight + edge, behavior:'instant'});
        selectScene(index);
    }
    if (!section.classList.contains('long')) return;
    const rect = event.target.getBoundingClientRect();
    const top = header.offsetHeight + 8 + (event.target.closest('.work') && compact.matches ? display.offsetHeight : 0);
    const delta = rect.top < top ? rect.top - top : Math.max(0, rect.bottom - innerHeight + 12);
    if (delta) {
        const start = section.offsetTop - header.offsetHeight;
        const end = start + section.offsetHeight - span;
        scrollTo({top:Math.max(start, Math.min(end, scrollY + delta)), behavior:'instant'});
    }
});
