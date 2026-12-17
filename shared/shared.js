/**
 * ==========================================================================
 * SALARY PULSE // NOYAU PARTAGÉ  (window.SP)
 *
 *   SP.CONFIG   constantes issues du planning (voir scheduleConfig.js)
 *   SP.Schedule moteur de planning (window.Schedule)
 *   SP.store    persistance LocalStorage défensive
 *   SP.audio    sons : API conservée pour les modules, mais muette (banque de sons retirée)
 *   SP.work     statut de travail + calculs de temps
 *   SP.hud      sticker date/heure + badge de statut
 *   SP.nav      transition « haki des rois » + retour ESC
 *   SP.onTick   horloge unique (1 Hz, alignée sur la seconde)
 *
 * Les pages déclarent <body data-sp-page="menu|dashboard|calendar|sites|rncp"> et
 * un <header data-sp-header> ; le shell (header, onglets, transition) est monté ici.
 * ==========================================================================
 */
(function () {
    'use strict';

    /* ---------------------------------------------------------------------
       1. CONFIGURATION DU CONTRAT
       --------------------------------------------------------------------- */
    // Données issues de shared/scheduleConfig.js + schedule-engine.js (à charger avant ce fichier)
    const Schedule = window.Schedule;
    if (!Schedule) {
        // Fichiers partiellement en cache : on l'explique au lieu d'échouer en silence
        document.addEventListener('DOMContentLoaded', () => {
            const n = document.createElement('p');
            n.setAttribute('role', 'alert');
            n.style.cssText = 'position:fixed;inset:auto 0 0 0;z-index:99999;margin:0;padding:12px 16px;background:#e50914;color:#fff;font:800 16px system-ui,sans-serif;text-align:center';
            n.textContent = 'Fichiers du site en cache obsolètes : rechargez la page avec Ctrl+F5 (ou Cmd+Maj+R).';
            document.body.appendChild(n);
        });
        throw new Error('window.Schedule est absent : scheduleConfig.js / schedule-engine.js non chargés.');
    }
    const CONFIG = Object.freeze({
        MONTHLY_NET: Schedule.CONFIG.MONTHLY_NET,
        MAX_MINUTES_JOUR: Schedule.MINUTES_PAR_JOUR, // minutes de bureau par jour d'entreprise
        PLAGES: Schedule.PLAGES,
        DATE_DEBUT_CONTRAT: Schedule.START
    });

    // page : titre de l'en-tête ; note : sous-titre de l'onglet commun
    const MODULES = Object.freeze([
        { id: 'dashboard', url: '../dashboard-salary/', kanji: '壱', page: 'Dashboard', note: 'Salaire en direct' },
        { id: 'calendar', url: '../calendar/', kanji: '弐', page: 'Calendrier', note: 'Entreprise et école' },
        { id: 'sites', url: '../sites/', kanji: '参', page: 'Mes sites', note: 'Portfolio et suivi' },
        { id: 'rncp', url: '../rncp/', kanji: '肆', page: 'Grille RNCP', note: '63 compétences' }
    ]);
    const MENU_URL = '../main-menu/';

    const prefersReducedMotion = () =>
        Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* ---------------------------------------------------------------------
       2. PERSISTANCE (LocalStorage défensif)
       Une seule clé ; toute lecture est validée, toute écriture protégée.
       --------------------------------------------------------------------- */
    const STORAGE_KEY = 'salary_pulse_state_v2';

    const jourCle = (date = new Date()) => date.toDateString();

    function entierBorne(valeur, max) {
        const n = Math.floor(Number(valeur));
        return Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : 0;
    }

    const etatVide = () => ({
        creditedMinutes: 0,
        bonusSimuleMinutes: 0,
        dateJour: null,
        audioActif: false,
        modeDemo: false
    });

    function lireBrut() {
        try {
            const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
            if (data && typeof data === 'object' && !Array.isArray(data)) return data;
        } catch (e) { /* JSON corrompu ou storage indisponible : état vide */ }
        return null;
    }

    /** État persistant validé. Les minutes d'un autre jour sont remises à zéro. */
    function charger() {
        const data = lireBrut();
        if (!data) return etatVide();
        const dateJour = typeof data.dateJour === 'string' ? data.dateJour : null;
        const memeJour = dateJour === jourCle();
        return {
            creditedMinutes: memeJour ? entierBorne(data.creditedMinutes, CONFIG.MAX_MINUTES_JOUR) : 0,
            // La simulation (bouton +1 min, démo) n'est jamais relue : elle disparaît au rechargement
            bonusSimuleMinutes: 0,
            dateJour: memeJour ? dateJour : null,
            audioActif: data.audioActif === true,
            modeDemo: false
        };
    }

    function sauvegarder(etat) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...etatVide(), ...etat }));
        } catch (e) { /* quota / navigation privée : on continue sans persistance */ }
    }

    /** Met à jour quelques champs sans écraser les autres. */
    function patch(champs) {
        sauvegarder({ ...charger(), ...champs });
    }

    /* ---------------------------------------------------------------------
       3. AUDIO (Web Audio, synthèse pure)
       Le contexte n'est créé qu'après un geste utilisateur (autoplay policy).
       --------------------------------------------------------------------- */
    const audio = (() => {
        let ctx = null;
        let sortie = null; // volume général + limiteur : les sons superposés ne saturent jamais
        let actif = charger().audioActif;
        const abonnes = new Set();

        function debloquer() {
            try {
                if (!ctx) {
                    const Ctor = window.AudioContext || window.webkitAudioContext;
                    if (!Ctor) return;
                    ctx = new Ctor();
                    const limiteur = ctx.createDynamicsCompressor();
                    sortie = ctx.createGain();
                    sortie.gain.value = 0.6;
                    sortie.connect(limiteur);
                    limiteur.connect(ctx.destination);
                }
                if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            } catch (e) { ctx = null; }
        }

        // Débloque au premier geste, quel que soit le module
        ['pointerdown', 'keydown', 'touchstart'].forEach((type) =>
            window.addEventListener(type, debloquer, { once: true, passive: true, capture: true }));

        /** Sons retirés (choix de DA) : sans window.SfxBank, jouer() ne fait rien. Pour les remettre, recharger une banque de sons qui définit window.SfxBank. */
        function jouer(nom) {
            const recette = window.SfxBank && window.SfxBank[nom];
            if (!recette || !actif || !ctx || ctx.state !== 'running') return;
            try { recette(ctx, sortie, ctx.currentTime + 0.005); } catch (e) { /* SFX best-effort */ }
        }

        const notifier = () => abonnes.forEach((fn) => fn(actif));

        return {
            play: jouer,
            isOn: () => actif,
            toggle() {
                actif = !actif;
                patch({ audioActif: actif });
                if (actif) { debloquer(); jouer('gain'); }
                notifier();
            },
            /** appelle fn(actif) immédiatement puis à chaque changement */
            subscribe(fn) { abonnes.add(fn); fn(actif); }
        };
    })();

    /* ---------------------------------------------------------------------
       4. STATUT DE TRAVAIL & TEMPS
       --------------------------------------------------------------------- */
    const fmtH = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}H${String(min % 60).padStart(2, '0')}`;
    const PAUSE = 'ACQUISITION EN PAUSE';

    const STATUTS = {
        working: (desc, contextText = 'WORKING') => ({ label: 'En poste', desc, badgeClass: 'status-working', contextText, contextClass: 'context-working', enPoste: true }),
        offduty: (desc, label = 'Repos') => ({ label, desc, badgeClass: 'status-offduty', contextText: label, contextClass: 'context-offduty', enPoste: false }),
        break: (reprise) => ({ label: 'Pause déjeuner', desc: `PAUSE // REPRISE À ${fmtH(reprise)}`, badgeClass: 'status-break', contextText: 'LUNCH BREAK', contextClass: 'context-break', enPoste: false }),
        complete: (label, desc) => ({ label, desc, badgeClass: 'status-complete', contextText: 'AFTER WORK', contextClass: 'context-afterwork', enPoste: false })
    };

    /**
     * Statut selon le type de jour (entreprise / école / week-end / férié) et l'heure.
     * Un jour non payé (week-end, ou type absent de PAID_DAY_TYPES) met l'acquisition en pause.
     * creditedMinutes + bonusSimule : minutes déjà comptées aujourd'hui (réelles + simulées).
     */
    function getWorkStatus(date, creditedMinutes = 0, bonusSimule = 0, demoActive = false) {
        if (demoActive) return { ...STATUTS.working('DÉMO ACTIVE // FLUX EN CONTINU'), contextText: 'DEMO MODE' };

        const type = Schedule.dayType(date);
        if (!Schedule.isPaidDay(date)) {
            const noms = { weekend: 'WEEK-END', holiday: 'JOUR FÉRIÉ', school: "JOUR D'ÉCOLE", outside: 'HORS ALTERNANCE' };
            const contexte = type === 'school' ? 'SCHOOL DAY' : type === 'holiday' ? 'HOLIDAY' : 'OFF DUTY';
            return STATUTS.offduty(`${noms[type] || 'JOUR NON PAYÉ'} // ${PAUSE}`, contexte);
        }
        if (creditedMinutes + bonusSimule >= CONFIG.MAX_MINUTES_JOUR) {
            return STATUTS.complete('Journée faite', `MISSION ACCOMPLIE // ${CONFIG.MAX_MINUTES_JOUR / 60}H EFFECTUÉES`);
        }
        const minutes = date.getHours() * 60 + date.getMinutes();
        const plages = CONFIG.PLAGES;
        if (minutes < plages[0].debut) return STATUTS.offduty(`HORS HORAIRES // DÉBUT À ${fmtH(plages[0].debut)}`);
        const lieu = type === 'school' ? "JOUR D'ÉCOLE" : "JOUR D'ENTREPRISE";
        const contexte = type === 'school' ? 'SCHOOL DAY' : 'WORKING';
        for (let i = 0; i < plages.length; i++) {
            if (minutes < plages[i].fin) {
                if (minutes >= plages[i].debut) return STATUTS.working(`${lieu} // POSTE ACTIF`, contexte);
                return STATUTS.break(plages[i].debut);
            }
        }
        return STATUTS.complete('Après le travail', `JOURNÉE TERMINÉE // ${fmtH(plages[plages.length - 1].fin)} DÉPASSÉ`);
    }

    /** Statut à partir de l'état persistant (menu, calendrier). */
    function statutCourant(date = new Date()) {
        const e = charger();
        return getWorkStatus(date, e.creditedMinutes, e.bonusSimuleMinutes, e.modeDemo);
    }

    /* ---------------------------------------------------------------------
       5. HORLOGE UNIQUE (1 Hz, alignée sur la seconde)
       --------------------------------------------------------------------- */
    const tickers = new Set();
    let tickTimer = null;

    function tick() {
        const now = new Date();
        tickers.forEach((fn) => fn(now));
        tickTimer = setTimeout(tick, 1000 - now.getMilliseconds() + 5);
    }

    function onTick(fn) {
        tickers.add(fn);
        fn(new Date());
        if (!tickTimer) tickTimer = setTimeout(tick, 1000);
    }

    // Les onglets en arrière-plan sont bridés : on rattrape immédiatement au retour
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && tickers.size) {
            clearTimeout(tickTimer);
            tick();
        }
    });

    /* ---------------------------------------------------------------------
       6. HUD (sticker date + statut)
       --------------------------------------------------------------------- */
    const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const pad2 = (n) => String(n).padStart(2, '0');

    const hudRefs = {};
    function hudRef(id) {
        if (!(id in hudRefs) || (hudRefs[id] && !hudRefs[id].isConnected)) hudRefs[id] = document.getElementById(id);
        return hudRefs[id];
    }
    function setText(id, valeur) {
        const el = hudRef(id);
        if (el && el.textContent !== String(valeur)) el.textContent = valeur;
    }

    function updateHUD(date, statut) {
        setText('hudDayVal', pad2(date.getDate()));
        setText('hudMonthNum', pad2(date.getMonth() + 1));
        setText('hudMonthName', MOIS[date.getMonth()]);
        setText('hudWeekdayText', JOURS[date.getDay()]);
        setText('hudLiveClock', `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`);
        setText('hudYearVal', date.getFullYear());

        const pill = hudRef('hudContextPill');
        if (pill) {
            const cls = `sticker-context-pill ${statut.contextClass}`;
            if (pill.className !== cls) pill.className = cls;
            setText('hudContextText', statut.contextText);
        }
        const badge = hudRef('statutBadge');
        if (badge) {
            const cls = `sp-status-badge ${statut.badgeClass}`;
            if (badge.className !== cls) badge.className = cls;
            setText('statutTexte', statut.label);
            setText('statutDescription', statut.desc.replace(' // ', ' · '));
        }
    }

    /** HUD autonome pour les pages sans moteur (menu, calendrier). */
    function startHUD() {
        onTick((now) => updateHUD(now, statutCourant(now)));
    }

    /* ---------------------------------------------------------------------
       7. NAVIGATION & TRANSITION « HAKI DES ROIS »
       --------------------------------------------------------------------- */
    const WIPE_FLAG = 'sp_wipe_reveal';
    let navigationEnCours = false;
    // La décharge part du dernier clic ; au clavier, du centre de l'élément actif ou de l'écran
    let origine = null;
    window.addEventListener('pointerdown', (e) => { origine = [e.clientX, e.clientY]; }, { passive: true, capture: true });
    window.addEventListener('keydown', () => { origine = null; }, { capture: true });
    const pointDepart = () => origine || [window.innerWidth / 2, window.innerHeight / 2];

    /**
     * Décharge de haki qui couvre l'écran, puis navigation.
     * La page suivante déchire le noir (voir playReveal).
     */
    function go(url, { sfx = 'confirm' } = {}) {
        if (navigationEnCours) return;
        navigationEnCours = true;
        audio.play(sfx);

        if (prefersReducedMotion() || !window.Haki) {
            window.location.href = url;
            return;
        }
        try { sessionStorage.setItem(WIPE_FLAG, '1'); } catch (e) { /* facultatif */ }
        window.Haki.couvrir(...pointDepart());
        setTimeout(() => { window.location.href = url; }, 340);
    }

    function goMenu() {
        go(MENU_URL, { sfx: 'back' });
    }

    function goModule(index) {
        const m = MODULES[index];
        if (!m) return;
        go(m.url);
    }

    /** Rejoue la sortie de transition si la page précédente en a lancé une. */
    function playReveal() {
        const racine = document.documentElement;
        let attendu = false;
        try {
            attendu = Boolean(sessionStorage.getItem(WIPE_FLAG));
            sessionStorage.removeItem(WIPE_FLAG);
        } catch (e) { /* facultatif */ }
        if (attendu && window.Haki && !prefersReducedMotion()) {
            window.Haki.reveler();
            const lever = () => racine.classList.remove('sp-couvert');
            requestAnimationFrame(() => requestAnimationFrame(lever));
            setTimeout(lever, 120); // filet si l'onglet est en arrière-plan (rAF suspendu)
        } else racine.classList.remove('sp-couvert');
    }

    // Retour arrière navigateur (bfcache) : on nettoie l'état de transition
    window.addEventListener('pageshow', (e) => {
        if (!e.persisted) return;
        navigationEnCours = false;
        if (window.Haki) window.Haki.vider();
    });

    /* ---------------------------------------------------------------------
       7b. HELPERS D'AFFICHAGE (titres en lettres, décharges de haki)
       --------------------------------------------------------------------- */
    /** Transforme le texte d'un élément en tuiles « lettre anonyme » (lisible par les lecteurs d'écran). */
    function ransom(el) {
        const texte = el.textContent.trim();
        el.setAttribute('aria-label', texte);
        el.classList.add('sp-ransom');
        el.textContent = '';
        texte.split(/\s+/).forEach((mot) => {
            const w = document.createElement('span');
            w.className = 'w';
            w.setAttribute('aria-hidden', 'true');
            [...mot].forEach((c) => {
                const l = document.createElement('span');
                l.className = 'l';
                l.textContent = c;
                w.appendChild(l);
            });
            el.appendChild(w);
        });
    }

    /**
     * Décharge de haki centrée sur un élément (gain à la minute, jour qui change, seconde du compte à rebours).
     * data-haki="0.3" sur l'élément règle la force. Nom historique conservé : les modules appellent ui.glitch().
     */
    function glitch(el) {
        if (prefersReducedMotion() || !el || !window.Haki || document.hidden) return;
        window.Haki.sur(el, { force: Number(el.dataset.haki) || 0.45 });
    }

    /* ---------------------------------------------------------------------
       8. SHELL (header, onglets, bouton audio, touche ESC)
       --------------------------------------------------------------------- */
    // Date et heure. Les identifiants hud* sont mis à jour par updateHUD (inchangé).
    function stickerMarkup() {
        return `
        <div class="sp-date" role="group" aria-label="Date et heure">
            <span id="hudWeekdayText">---</span><b id="hudDayVal">--</b><span id="hudMonthName">---</span><span id="hudYearVal">----</span>
            <span class="time-clock-val" id="hudLiveClock">--:--:--</span>
            <span id="hudContextPill" class="sticker-context-pill"><span id="hudContextText"></span></span>
        </div>`;
    }

    // Sons retirés à la demande de l'utilisateur (17/12/2026) : plus de bouton son dans les en-têtes.

    const statusMarkup = () => `
        <div class="hud-status-wrapper">
            <span class="hud-status-caption" id="statutDescription"></span>
            <div id="statutBadge" class="sp-status-badge status-offduty">
                <span class="sp-status-radar" aria-hidden="true"></span>
                <span id="statutTexte" class="status-main">--</span>
            </div>
        </div>`;

    /** Barre commune : retour au menu, modules, heure et son. L'illustration de la page est posée derrière le contenu (shared.css). */
    function moduleHeaderMarkup(page) {
        const ouvert = MODULES.find((m) => m.id === page);
        return `
        <div class="nv-art" aria-hidden="true"></div>
        <div class="nv">
            <a href="${MENU_URL}" id="btnBackToMenu" class="nv-marque" aria-keyshortcuts="Escape" aria-label="Retour au menu principal (Échap)">Salary<b>/</b>Pulse</a>
            <nav class="nv-nav" aria-label="Modules"><ul>${MODULES.map((m, i) => `<li><a href="${m.url}" data-sp-module="${i}"${m.id === page ? ' aria-current="page"' : ''}><em aria-hidden="true">${m.kanji}</em>${m.page}</a></li>`).join('')}</ul></nav>
            <div class="nv-outils">${stickerMarkup()}</div>
        </div>
        <div class="nv-titre"><h1>${ouvert ? `<span class="nv-kanji" aria-hidden="true">${ouvert.kanji}</span>${ouvert.page}` : 'Salary Pulse'}</h1>${statusMarkup()}</div>`;
    }

    function mountShell() {
        const page = document.body.dataset.spPage || '';

        // Lien d'évitement
        const main = document.querySelector('main');
        if (main) {
            if (!main.id) main.id = 'spMain';
            main.tabIndex = -1;
            const skip = document.createElement('a');
            skip.className = 'sp-skip';
            skip.href = `#${main.id}`;
            skip.textContent = 'Aller au contenu';
            document.body.prepend(skip);
        }

        // Header : le menu fournit le sien, les modules utilisent le gabarit commun
        const header = document.querySelector('[data-sp-header]');
        if (header && header.dataset.spHeader === 'module') header.innerHTML = moduleHeaderMarkup(page);
        if (header && header.dataset.spHeader === 'menu') {
            header.innerHTML = `${stickerMarkup()}${statusMarkup()}`;
        }

        playReveal();

        // Pages sans moteur propre (calendrier) : HUD piloté par l'état persistant
        if (document.body.dataset.spHud === 'auto') startHUD();

        // Bouton SFX (présent dans tous les headers)
        const btn = document.getElementById('btnHeaderAudio');
        if (btn) {
            btn.addEventListener('click', () => audio.toggle());
            audio.subscribe((on) => {
                btn.setAttribute('aria-pressed', String(on));
                setText('headerAudioLabel', on ? 'Son activé' : 'Son coupé');
                document.querySelectorAll('[data-sp-audio-state]').forEach((el) => { el.textContent = on ? 'Activé' : 'Désactivé'; });
            });
        }

        // Onglets communs : passage direct d'un module à l'autre, avec la même transition que le menu
        document.querySelectorAll('[data-sp-module]').forEach((lien) => {
            if (lien.hasAttribute('aria-current')) lien.closest('ul').scrollLeft = lien.parentElement.offsetLeft - 60; // mobile : onglet ouvert visible
            lien.addEventListener('click', (e) => {
                if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; // nouvel onglet : comportement natif
                e.preventDefault();
                if (!lien.hasAttribute('aria-current')) goModule(Number(lien.dataset.spModule));
            });
        });

        // Retour au menu (lien + touche ESC) depuis tout module
        if (page && page !== 'menu') {
            const back = document.getElementById('btnBackToMenu');
            [back, ...document.querySelectorAll('[data-sp-back]')].filter(Boolean).forEach((el) =>
                el.addEventListener('click', (e) => { e.preventDefault(); goMenu(); }));
            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !e.defaultPrevented && !e.repeat) { e.preventDefault(); goMenu(); }
            });
        }
    }

    // Les éléments [data-ransom] deviennent des tuiles découpées
    const initRansom = () => document.querySelectorAll('[data-ransom]').forEach(ransom);

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { mountShell(); initRansom(); });
    else { mountShell(); initRansom(); }

    window.SP = {
        CONFIG, MODULES, MENU_URL,
        store: { charger, sauvegarder, patch, jourCle },
        audio,
        work: { getWorkStatus, statutCourant },
        Schedule,
        hud: { update: updateHUD, start: startHUD, setText },
        nav: { go, goMenu, goModule },
        onTick,
        ui: { ransom, glitch },
        prefersReducedMotion
    };
})();
