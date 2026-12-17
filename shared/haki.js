/**
 * HAKI DES ROIS // éclairs noirs à lueur rouge, dessinés en Canvas 2D (window.Haki).
 *
 *   Haki.calque(canvas)      -> { burst, arc } : éclairs dans un canvas de la page
 *   Haki.burst(x, y, opts)   décharge plein écran depuis un point (force de 0 à 1)
 *   Haki.couvrir(x, y)       transition, aller : l'encre explose depuis le point et couvre l'écran
 *   Haki.reveler()           transition, retour : l'encre se déchire et laisse voir la page
 *
 * Aucune boucle ne tourne quand rien n'est affiché. prefers-reduced-motion : rien n'est dessiné.
 */
(function () {
    'use strict';

    const ROUGE = '255, 26, 72';
    const KANJI = '覇王色';
    const POLICE = '"Yuji Boku", "Yu Mincho", serif';
    const calme = () => Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const hasard = (a, b) => a + Math.random() * (b - a);
    const signe = () => (Math.random() < 0.5 ? -1 : 1);

    /* ---------- géométrie d'un éclair ---------- */
    /** Ligne brisée par déplacement du point milieu : l'angle reste sec, comme un trait d'encre. */
    function trace(x0, y0, x1, y1) {
        let pts = [[x0, y0], [x1, y1]];
        let ampl = Math.hypot(x1 - x0, y1 - y0) * 0.17;
        while (pts.length < 34 && ampl > 2.5) {
            const n = [pts[0]];
            for (let i = 1; i < pts.length; i++) {
                const [ax, ay] = pts[i - 1];
                const [bx, by] = pts[i];
                const l = Math.hypot(bx - ax, by - ay) || 1;
                const e = hasard(-1, 1) * ampl;
                n.push([(ax + bx) / 2 - ((by - ay) / l) * e, (ay + by) / 2 + ((bx - ax) / l) * e], [bx, by]);
            }
            pts = n;
            ampl *= 0.54;
        }
        return pts;
    }

    /** Éclair ramifié : liste de lames pleines (large à la base, pointe effilée). */
    function eclair(x, y, angle, longueur, epaisseur, rang = 0, lames = []) {
        const pts = trace(x, y, x + Math.cos(angle) * longueur, y + Math.sin(angle) * longueur);
        const gauche = [];
        const droite = [];
        pts.forEach(([px, py], i) => {
            const [ax, ay] = pts[Math.max(0, i - 1)];
            const [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
            const l = Math.hypot(bx - ax, by - ay) || 1;
            const w = epaisseur * Math.pow(1 - i / (pts.length - 1), 0.75) * hasard(0.65, 1.2);
            gauche.push([px - ((by - ay) / l) * w, py + ((bx - ax) / l) * w]);
            droite.unshift([px + ((by - ay) / l) * w, py - ((bx - ax) / l) * w]);
        });
        const lame = new Path2D();
        gauche.concat(droite).forEach(([px, py], i) => (i ? lame.lineTo(px, py) : lame.moveTo(px, py)));
        lame.closePath();
        lames.push(lame);

        if (rang < 2) {
            for (let k = rang ? 1 : 3; k > 0; k--) {
                const i = Math.floor(pts.length * hasard(0.18, 0.8));
                eclair(pts[i][0], pts[i][1], angle + signe() * hasard(0.35, 0.95), longueur * hasard(0.22, 0.46), epaisseur * 0.55, rang + 1, lames);
            }
        }
        return lames;
    }

    /** Lueur rouge, liseré clair, cœur noir. */
    function peindre(c, lames, alpha) {
        c.lineJoin = 'round';
        c.globalAlpha = alpha;
        [[26, `rgba(${ROUGE}, 0.10)`], [12, `rgba(${ROUGE}, 0.26)`], [5, `rgb(${ROUGE})`], [1.6, '#ffc9d4']].forEach(([l, couleur]) => {
            c.lineWidth = l;
            c.strokeStyle = couleur;
            lames.forEach((p) => c.stroke(p));
        });
        c.fillStyle = '#050208';
        lames.forEach((p) => c.fill(p));
        c.globalAlpha = 1;
    }

    /* ---------- un calque = un canvas + ses effets en cours ---------- */
    function calque(canvas) {
        const c = canvas.getContext('2d');
        const effets = new Set();
        let L = 0;
        let H = 0;
        let boucle = 0;

        function taille() {
            const r = Math.min(window.devicePixelRatio || 1, 1.5);
            const b = canvas.getBoundingClientRect();
            L = b.width || window.innerWidth;
            H = b.height || window.innerHeight;
            const w = Math.round(L * r);
            const h = Math.round(H * r);
            if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
            c.setTransform(r, 0, 0, r, 0, 0);
        }

        function image(t) {
            c.clearRect(0, 0, L, H);
            effets.forEach((e) => {
                if (e.debut === null) e.debut = t;
                const p = Math.min(1, (t - e.debut) / e.duree);
                e.dessin(p, t);
                if (p >= 1 && !e.reste) effets.delete(e);
            });
            boucle = effets.size ? requestAnimationFrame(image) : 0;
            if (!boucle) c.clearRect(0, 0, L, H);
        }

        function lancer(duree, dessin, reste = false) {
            taille();
            const e = { debut: null, duree, dessin, reste };
            effets.add(e);
            if (!boucle) boucle = requestAnimationFrame(image);
            return e;
        }

        /** Décharge : éclairs en étoile redessinés toutes les 60 ms, onde de choc, flash. */
        function burst(x, y, { force = 1, angles = null, duree = 420 + 260 * force, onde = true } = {}) {
            if (calme()) return;
            let lames = [];
            let prochain = 0;
            const portee = Math.max(L || window.innerWidth, H || window.innerHeight) * (0.16 + 0.5 * force);
            lancer(duree, (p, t) => {
                if (t >= prochain && p < 0.72) {
                    prochain = t + 60;
                    lames = [];
                    const n = angles ? angles.length : Math.round(4 + 6 * force);
                    for (let i = 0; i < n; i++) {
                        const a = angles ? angles[i] + hasard(-0.2, 0.2) : (i / n) * Math.PI * 2 + hasard(-0.35, 0.35);
                        eclair(x, y, a, portee * hasard(0.45, 1), 2 + 6 * force, 0, lames);
                    }
                }
                if (onde) {
                    const halo = c.createRadialGradient(x, y, 0, x, y, portee);
                    halo.addColorStop(0, `rgba(${ROUGE}, ${0.5 * force * (1 - p)})`);
                    halo.addColorStop(1, `rgba(${ROUGE}, 0)`);
                    c.fillStyle = halo;
                    c.fillRect(0, 0, L, H);
                    const r = portee * 1.5 * (1 - Math.pow(1 - p, 3));
                    c.lineWidth = 2 + 26 * force * (1 - p);
                    c.strokeStyle = `rgba(${ROUGE}, ${0.5 * (1 - p)})`;
                    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
                }
                peindre(c, lames, p < 0.6 ? 1 : (1 - p) / 0.4);
            });
        }

        /** Tache d'encre hérissée : contour tiré une fois, agrandi ensuite. */
        function etoile() {
            const n = 92;
            return Array.from({ length: n }, (_, i) => [(i / n) * Math.PI * 2, i % 2 ? hasard(0.62, 0.8) : hasard(0.86, 1.25)]);
        }
        function tache(contour, x, y, r) {
            c.beginPath();
            contour.forEach(([a, k], i) => c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * k, y + Math.sin(a) * r * k));
            c.closePath();
        }
        function kanji(alpha, echelle) {
            const corps = Math.min(L * 0.24, H * 0.42) * echelle;
            c.save();
            c.globalAlpha = alpha;
            c.font = `${corps}px ${POLICE}`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillStyle = '#fff';
            c.shadowColor = `rgb(${ROUGE})`;
            c.shadowBlur = 40;
            c.fillText(KANJI, L / 2, H / 2);
            c.restore();
        }

        function couvrir(x, y) {
            taille();
            const contour = etoile();
            const max = Math.hypot(Math.max(x, L - x), Math.max(y, H - y)) / 0.58;
            burst(x, y, { force: 1, duree: 340 });
            lancer(320, (p) => {
                tache(contour, x, y, max * Math.pow(p, 2.1));
                c.lineWidth = 16; c.strokeStyle = `rgb(${ROUGE})`; c.stroke();
                c.fillStyle = '#050208'; c.fill();
                if (p > 0.5) kanji((p - 0.5) * 2, 1.25 - 0.25 * p);
            }, true);
        }

        function reveler(fini) {
            taille();
            const contour = etoile();
            const x = L / 2;
            const y = H / 2;
            const max = Math.hypot(x, y) / 0.58;
            lancer(620, (p) => {
                const ouvre = Math.max(0, (p - 0.22) / 0.78);
                c.fillStyle = '#050208';
                c.fillRect(0, 0, L, H);
                if (ouvre < 0.25) kanji(1 - ouvre * 4, 1 + p * 0.08);
                if (ouvre > 0) {
                    const r = max * Math.pow(ouvre, 1.7);
                    tache(contour, x, y, r);
                    c.lineWidth = 18; c.strokeStyle = `rgb(${ROUGE})`; c.stroke();
                    c.globalCompositeOperation = 'destination-out';
                    c.fill();
                    c.globalCompositeOperation = 'source-over';
                }
                if (p >= 1 && fini) fini();
            });
        }

        function vider() { effets.clear(); }

        return { burst, couvrir, reveler, vider, taille };
    }

    /* ---------- calque plein écran commun (créé à la première utilisation) ---------- */
    let commun = null;
    function plein() {
        if (!commun) {
            const canvas = document.createElement('canvas');
            canvas.className = 'sp-haki';
            canvas.setAttribute('aria-hidden', 'true');
            document.body.appendChild(canvas);
            commun = calque(canvas);
            commun.taille();
        }
        return commun;
    }

    if (document.fonts && document.fonts.load) document.fonts.load(`100px ${POLICE}`, KANJI).catch(() => {});

    window.Haki = {
        calque,
        burst: (x, y, o) => plein().burst(x, y, o),
        /** Décharge centrée sur un élément. */
        sur(el, o) {
            const b = el.getBoundingClientRect();
            if (b.bottom < 0 || b.top > window.innerHeight) return; // hors écran : inutile
            plein().burst(b.left + b.width / 2, b.top + b.height / 2, o);
        },
        couvrir: (x, y) => plein().couvrir(x, y),
        reveler: (fini) => plein().reveler(fini),
        vider: () => { if (commun) commun.vider(); }
    };
})();
