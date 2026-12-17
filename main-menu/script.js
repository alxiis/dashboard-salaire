/**
 * MAIN MENU // 覇王色 : faille entre Imu et Xebec, sélection des modules
 * Source de vérité unique : selectedModuleIndex (0 Dashboard · 1 Calendrier · 2 Mes sites · 3 Grille RNCP).
 * Clavier, souris, tactile et focus passent tous par select() → render().
 */
(function () {
    'use strict';

    const { CONFIG, audio, nav, hud, work, onTick, Schedule, prefersReducedMotion } = window.SP;

    const commandes = Array.from(document.querySelectorAll('.mm-cmd'));
    const corps = document.body.style;
    const LAUNCH_IMPACT_MS = 150;

    let selectedModuleIndex = 0;
    let lancement = false;

    /* ---------- la faille : Xebec gagne du terrain à mesure que le mois est gagné ---------- */
    const front = { mois: 0.5, pousse: 0 };
    const portrait = () => window.matchMedia('(max-aspect-ratio: 1/1), (max-width: 760px)').matches;
    const faille = document.getElementById('mmFaille');
    const eclairs = window.Haki && !prefersReducedMotion() ? window.Haki.calque(document.getElementById('mmEclairs')) : null;

    /** Extrémités de la faille en pixels, dans le repère du calque .mm-monde. */
    function extremites() {
        const monde = faille.getBoundingClientRect();
        const fx = Number(corps.getPropertyValue('--fx')) || 0.58;
        const fb = Number(corps.getPropertyValue('--fb')) || 0.4;
        if (portrait()) return { l: monde.width, h: monde.height, a: [0, (fb * 0.46 + 0.14) * monde.height], b: [monde.width, fx * 0.46 * monde.height] };
        return { l: monde.width, h: monde.height, a: [fx * monde.width, 0], b: [fb * monde.width, monde.height] };
    }

    /** Trait brisé noir, doublé d'une lueur rouge, avec quelques branches. */
    function dessinerFaille() {
        const { l, h, a, b } = extremites();
        if (!l || !h) return;
        const n = 11;
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const lng = Math.hypot(dx, dy);
        const [nx, ny] = [-dy / lng, dx / lng];
        const pts = [];
        for (let i = 0; i <= n; i++) {
            const t = i / n;
            const ecart = i === 0 || i === n ? 0 : (Math.random() - 0.5) * 46;
            pts.push([a[0] + dx * t + nx * ecart, a[1] + dy * t + ny * ecart]);
        }
        const d = (p) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}`;
        const branches = [3, 6, 9].map((i) => {
            const [x, y] = pts[i];
            const sens = Math.random() < 0.5 ? -1 : 1;
            return d([[x, y], [x + nx * sens * 40 + dx / n * 0.3, y + ny * sens * 40 + dy / n * 0.3], [x + nx * sens * 70 + dx / n * 0.8, y + ny * sens * 70 + dy / n * 0.8]]);
        });
        faille.setAttribute('viewBox', `0 0 ${l.toFixed(0)} ${h.toFixed(0)}`);
        faille.innerHTML = `<g fill="none" stroke-linejoin="bevel" stroke-linecap="square">
            <path d="${d(pts)}" stroke="#ff1438" stroke-width="18" opacity="0.45"/>
            <path d="${d(pts)}" stroke="#07050a" stroke-width="8"/>
            ${branches.map((p) => `<path d="${p}" stroke="#07050a" stroke-width="4"/>`).join('')}</g>`;
        return pts;
    }

    function majFront() {
        const pousse = front.pousse;
        const fx = 0.62 - front.mois * 0.14 + pousse;
        corps.setProperty('--fx', fx.toFixed(4));
        corps.setProperty('--fb', (fx - 0.19).toFixed(4));
        dessinerFaille();
    }

    // Décharges spontanées le long de la faille
    (function orage() {
        setTimeout(() => {
            if (eclairs && !document.hidden && !lancement) {
                const pts = dessinerFaille();
                if (pts) {
                    const [x, y] = pts[2 + Math.floor(Math.random() * 7)];
                    eclairs.burst(x, y, { force: 0.18 + Math.random() * 0.22, duree: 420, onde: false });
                }
            }
            orage();
        }, 2400 + Math.random() * 3000);
    })();
    window.addEventListener('resize', dessinerFaille);

    /* ---------- rendu dérivé de l'état ---------- */
    function render() {
        commandes.forEach((cmd, i) => {
            const actif = i === selectedModuleIndex;
            cmd.classList.toggle('is-selected', actif);
            if (actif) cmd.setAttribute('aria-current', 'true');
            else cmd.removeAttribute('aria-current');
        });
        // Le camp du module survolé pousse la faille
        front.pousse = commandes[selectedModuleIndex].dataset.camp === 'imu' ? 0.03 : -0.03;
        majFront();
    }

    function select(index, { son = true, focus = false } = {}) {
        const suivant = (index + commandes.length) % commandes.length;
        if (suivant === selectedModuleIndex) return;
        selectedModuleIndex = suivant;
        render();
        if (son) audio.play('hover');
        if (focus) commandes[suivant].focus({ preventScroll: true });
    }

    /* ---------- lancement : plaque rouge → haki plein écran → module ---------- */
    function ouvrir(index) {
        if (lancement) return;
        lancement = true;
        select(index, { son: false });
        commandes[selectedModuleIndex].classList.add('is-launching');
        setTimeout(() => nav.goModule(selectedModuleIndex), prefersReducedMotion() ? 0 : LAUNCH_IMPACT_MS);
    }

    /* ---------- entrées ---------- */
    commandes.forEach((cmd, i) => {
        cmd.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !lancement) select(i); });
        cmd.addEventListener('focus', () => { if (!lancement) select(i); });
        cmd.addEventListener('click', (e) => { e.preventDefault(); ouvrir(i); });
    });

    window.addEventListener('keydown', (e) => {
        if (lancement || e.ctrlKey || e.metaKey || e.altKey) return;
        // e.key : indépendant de la disposition (AZERTY : Z/S, QWERTY : W/S)
        switch (e.key.length === 1 ? e.key.toLowerCase() : e.key) {
            case 'ArrowDown': case 'ArrowRight': case 's':
                e.preventDefault(); select(selectedModuleIndex + 1, { focus: true }); break;
            case 'ArrowUp': case 'ArrowLeft': case 'w': case 'z':
                e.preventDefault(); select(selectedModuleIndex - 1, { focus: true }); break;
            case 'Enter': case ' ':
                if (e.target instanceof HTMLElement && e.target.closest('button')) return;
                e.preventDefault(); if (!e.repeat) ouvrir(selectedModuleIndex); break;
            default:
        }
    });

    // Retour depuis le cache navigateur : on repart d'un état propre
    window.addEventListener('pageshow', (e) => {
        if (!e.persisted) return;
        lancement = false;
        commandes.forEach((c) => c.classList.remove('is-launching'));
    });

    /* ---------- données vivantes (issues des moteurs, jamais hardcodées) ---------- */
    const eur = (n, d = 2) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const TYPES = { company: 'jour d’entreprise', school: 'jour d’école', weekend: 'week-end', holiday: 'jour férié', outside: 'hors alternance' };
    let minute = '';

    /** Montant du mois, part des jours payés écoulés, part de l'alternance écoulée. */
    function majDonnees(now) {
        const g = Schedule.earnings(now);
        const mois = g.paidDaysMonth ? Math.min(1, (g.paidDaysDone + (g.active ? Schedule.dayFraction(now) : 0)) / g.paidDaysMonth) : 0;
        const alternance = Schedule.yearProgress(now).overall.ratio;
        front.mois = mois;
        majFront();
        corps.setProperty('--mois', mois.toFixed(4));
        corps.setProperty('--alternance', alternance.toFixed(4));
        hud.setText('mmMois', eur(g.month));
        hud.setText('mmMinute', `+${eur(g.daily / CONFIG.MAX_MINUTES_JOUR, 4)} € à chaque minute travaillée`);
        hud.setText('mmPctMois', `${Math.round(mois * 100)} %`);
        hud.setText('mmPctAlt', `${Math.round(alternance * 100)} %`);
        hud.setText('mmJour', TYPES[Schedule.dayType(now)]);
    }

    onTick((now) => {
        hud.update(now, work.statutCourant(now));
        const m = `${now.getHours()}:${now.getMinutes()}`;
        if (m !== minute) { minute = m; majDonnees(now); }
    });

    /* ---------- init ---------- */
    render();
})();
