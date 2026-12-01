// animation seulement quand la rubrique est arrivée à l'écran
let themeObserver, themeTimer, themeFrame;
function selectTheme() {
    const hash = location.hash;
    themeObserver?.disconnect();
    clearTimeout(themeTimer);
    cancelAnimationFrame(themeFrame);
    const group = /^#theme-[1-7]$/.test(hash) ? document.getElementById(hash.slice(1)) : null;
    document.querySelectorAll('.topic-group').forEach(item => item.classList.remove('topic-selected', 'topic-flash'));
    document.querySelectorAll('.theme-tile').forEach(tile => {
        if (group && tile.hash === hash) tile.setAttribute('aria-current', 'location');
        else tile.removeAttribute('aria-current');
    });
    if (!group) return;
    group.classList.add('topic-selected');
    // attend que le défilement se stabilise, y compris sur les longues distances
    function waitForStop() {
        let lastY = window.scrollY, stableSince = performance.now();
        function check(now) {
            if (Math.abs(window.scrollY - lastY) > .5) stableSince = now;
            lastY = window.scrollY;
            const rect = group.getBoundingClientRect();
            if (rect.top >= 50 && rect.top < innerHeight - 80 && now - stableSince >= 180) {
                group.classList.add('topic-flash');
                themeTimer = setTimeout(() => group.classList.remove('topic-flash'), 1250);
            } else if (now - stableSince < 1200) themeFrame = requestAnimationFrame(check);
        }
        themeFrame = requestAnimationFrame(check);
    }
    themeObserver = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            themeObserver.disconnect();
            waitForStop();
        }
    }, { rootMargin: '-70px 0px -80px 0px' });
    themeObserver.observe(group);
}
window.addEventListener('hashchange', selectTheme);
document.querySelectorAll('.theme-tile').forEach(tile => tile.addEventListener('click', () => {
    if (location.hash === tile.hash) selectTheme();
}));
selectTheme();

// le fil reste latéral sur ordinateur, bulle sur mobile
const newsMobile = matchMedia('(max-width: 850px)');
const newsSection = document.querySelector('#liste-articles');
const newsFeed = document.querySelector('#news-feed');
const newsToggle = document.querySelector('.news-toggle');
const newsClose = document.querySelector('.news-close');
let inArticles = false, newsOpen = false;
function updateNews() {
    const small = newsMobile.matches;
    if (!small || !inArticles) newsOpen = false;
    newsToggle.hidden = !small || !inArticles;
    newsClose.hidden = !small;
    newsFeed.classList.toggle('news-open', small && newsOpen);
    newsFeed.inert = small && !newsOpen;
    newsToggle.setAttribute('aria-expanded', String(newsOpen));
    newsToggle.setAttribute('aria-label', newsOpen ? 'Fermer le fil d’actualité' : 'Ouvrir le fil d’actualité');
}
new IntersectionObserver(([entry]) => {
    inArticles = entry.isIntersecting;
    updateNews();
}, { rootMargin: '-80px 0px -80px 0px' }).observe(newsSection);
newsToggle.addEventListener('click', () => {
    newsOpen = !newsOpen; updateNews();
    if (newsOpen) newsClose.focus({ preventScroll: true });
});
function closeNews() { newsOpen = false; updateNews(); if (!newsToggle.hidden) newsToggle.focus({ preventScroll: true }); }
newsClose.addEventListener('click', closeNews);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && newsOpen) closeNews(); });
newsMobile.addEventListener('change', updateNews);
updateNews();

// une image par page : couverture 00, articles 01-28, dos 29
const last = 29;
const spread = document.querySelector('#magazine-spread');
const stage = document.querySelector('#magazine-stage');
const previous = document.querySelector('#mag-prev');
const next = document.querySelector('#mag-next');
const home = document.querySelector('#mag-home');
const end = document.querySelector('#mag-end');
const position = document.querySelector('#mag-position');
const progress = document.querySelector('#mag-progress');
const mobile = matchMedia('(max-width: 650px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const labels = ['Couverture'];
document.querySelectorAll('.topic-row').forEach(article => {
    const title = article.querySelector('h4').textContent.trim();
    labels.push(title + ' — 1/2', title + ' — 2/2');
});
labels.push('Dos du magazine');
let current = 0, turning = false;
const cache = new Map();
function load(index) {
    if (index === null) return Promise.resolve(null);
    if (!cache.has(index)) {
        const img = new Image();
        img.src = 'public/magazine/page-' + String(index).padStart(2, '0') + '.webp';
        cache.set(index, img.decode().then(() => img).catch(() => null));
    }
    return cache.get(index);
}
function visible(index, small = mobile.matches) {
    if (small) return [index];
    if (index === 0) return [null, 0];
    if (index === last) return [last, null];
    return [index, index + 1];
}
function leaf(index, side, art) {
    const el = document.createElement('div');
    el.className = 'magazine-leaf ' + side;
    if (index === null) { el.classList.add('blank'); return el; }
    el.dataset.page = index;
    if (art) {
        const img = art.cloneNode();
        img.alt = labels[index];
        img.draggable = false;
        el.append(img);
    } else { el.textContent = labels[index]; }
    return el;
}
function controls() {
    previous.disabled = turning || current === 0;
    next.disabled = turning || current === last;
    home.disabled = turning || current === 0;
    end.disabled = turning || current === last;
    position.textContent = current === 0 ? 'Couverture' : current === last ? 'Dos du magazine' : mobile.matches ? 'Page ' + current + ' / 28' : 'Pages ' + current + ' – ' + (current + 1) + ' / 28';
    progress.style.width = current / last * 100 + '%';
}
function targetFor(direction, small = mobile.matches) {
    if (small) return current + direction;
    if (direction > 0) return current === 0 ? 1 : Math.min(last, current + 2);
    return current === 1 ? 0 : current === last ? 27 : current - 2;
}
function preload() {
    const keep = new Set(visible(current));
    for (const dir of [-1, 1]) {
        const t = targetFor(dir);
        if (t >= 0 && t <= last) visible(t).forEach(i => keep.add(i));
    }
    for (const i of cache.keys()) if (!keep.has(i)) cache.delete(i);
    keep.forEach(load);
}
function paint(indices, images) {
    spread.replaceChildren(...indices.map((i, n) => leaf(i, n === 0 ? 'left' : 'right', images[n])));
}
async function render() {
    const indices = visible(current);
    paint(indices, await Promise.all(indices.map(load)));
    controls(); preload();
}
async function turn(direction) {
    if (turning) return;
    const small = mobile.matches, target = targetFor(direction, small);
    if (target < 0 || target > last || target === current) return;
    turning = true; controls();
    const old = visible(current, small), future = visible(target, small);
    const [a, b] = await Promise.all([Promise.all(old.map(load)), Promise.all(future.map(load))]);
    if (!reducedMotion.matches && small === mobile.matches) {
        const flip = document.createElement('div');
        flip.className = 'magazine-turn ' + (direction > 0 ? 'forward' : 'backward');
        flip.setAttribute('aria-hidden', 'true');
        if (small) {
            // aucune page visible sous la feuille : deux faces, rotation inversée au retour
            spread.replaceChildren();
            flip.append(leaf(old[0], 'front', a[0]), leaf(future[0], 'reverse', b[0]));
        } else {
            // la page immobile reste en place jusqu'à la fin du mouvement
            const forward = direction > 0;
            paint(forward ? [old[0], future[1]] : [future[0], old[1]], forward ? [a[0], b[1]] : [b[0], a[1]]);
            flip.append(leaf(old[forward ? 1 : 0], 'front', a[forward ? 1 : 0]), leaf(future[forward ? 0 : 1], 'reverse', b[forward ? 0 : 1]));
        }
        spread.append(flip);
        await new Promise(resolve => {
            const animation = flip.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(' + (direction > 0 ? -180 : 180) + 'deg)' }], { duration: small ? 360 : 460, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
            animation.finished.then(resolve, resolve);
        });
    }
    current = target;
    if (!mobile.matches && current > 0 && current < last && current % 2 === 0) current--;
    if (small === mobile.matches) paint(future, b); else await render();
    turning = false; controls(); preload();
}
previous.addEventListener('click', () => turn(-1));
next.addEventListener('click', () => turn(1));
async function jumpTo(page) {
    if (turning) return;
    turning = true; controls();
    current = page;
    await render();
    turning = false; controls();
}
home.addEventListener('click', () => jumpTo(0));
end.addEventListener('click', () => jumpTo(last));
stage.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); }
});
let touchStart = null;
stage.addEventListener('touchstart', e => { touchStart = [e.changedTouches[0].clientX, e.changedTouches[0].clientY]; }, { passive: true });
stage.addEventListener('touchend', e => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart[0], dy = e.changedTouches[0].clientY - touchStart[1]; touchStart = null;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
}, { passive: true });
mobile.addEventListener('change', () => {
    if (turning) return;
    if (!mobile.matches && current > 0 && current < last && current % 2 === 0) current--;
    render();
});
render();
