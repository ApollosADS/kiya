/* KIYA — comportements des écrans ajoutés en phase 3.
   Chaque page déclare son écran par <body data-screen="…">.
   Dépend de kiya-ds.js (KiyaDS) et kiya-app.js (KiyaApp) ; kiya-flow.js (Kiya) si présent. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const body = document.body;
  const screen = body.dataset.screen || '';
  const toast = (m, o) => window.KiyaDS && KiyaDS.toast(m, o);
  const go = (url) => { location.href = url; };

  /* ---------- Génériques ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-toast]');
    if (!t) return;
    if (t.tagName === 'A') e.preventDefault();
    toast(t.getAttribute('data-toast'), { type: t.dataset.toastType || 'success' });
  });

  /* Recherche et filtres de liste : data-list-search / data-list-filter="id" ; éléments data-cat + data-search */
  function filterList(id) {
    const host = document.getElementById(id);
    if (!host) return;
    const q = ($(`[data-list-search="${id}"]`)?.value || '').trim().toLowerCase();
    const chip = $(`[data-list-filter="${id}"] [aria-pressed="true"], [data-list-filter="${id}"] option:checked`);
    const cat = chip ? (chip.dataset.cat || chip.value || 'all') : 'all';
    let shown = 0;
    $$('[data-cat]', host).forEach((row) => {
      const okCat = cat === 'all' || (row.dataset.cat || '').split(' ').includes(cat);
      const okQ = !q || (row.dataset.search || row.textContent).toLowerCase().includes(q);
      row.hidden = !(okCat && okQ);
      if (!row.hidden) shown++;
    });
    $$('[data-group]', host).forEach((g) => { g.hidden = !$$('[data-cat]', g).some((r) => !r.hidden); });
    const empty = $(`[data-list-empty="${id}"]`);
    if (empty) empty.hidden = shown > 0;
    $$('[data-list-empty-row]', host).forEach((r) => { r.hidden = shown > 0; });
    const count = $(`[data-list-count="${id}"]`);
    if (count) count.textContent = shown + (shown > 1 ? ' résultats' : ' résultat');
  }
  document.addEventListener('input', (e) => { const id = e.target.dataset?.listSearch; if (id) filterList(id); });
  document.addEventListener('change', (e) => { const f = e.target.closest('[data-list-filter]'); if (f) filterList(f.dataset.listFilter); });
  document.addEventListener('k-select', (e) => { const f = e.target.closest('[data-list-filter]'); if (f) filterList(f.dataset.listFilter); });

  /* Panneaux à onglets segmentés : .k-segmented[data-panels] > button[data-panel] ; [data-panel-id] */
  document.addEventListener('k-select', (e) => {
    const seg = e.target.closest('[data-panels]');
    if (!seg) return;
    const key = e.target.dataset.panel;
    $$(`[data-panel-of="${seg.dataset.panels}"]`).forEach((p) => { p.hidden = p.dataset.panelId !== key; });
  });

  const digits = (v) => String(v || '').replace(/\D/g, '');

  /* ---------- Lancement et présentation ---------- */
  function onboarding() {
    const splash = $('#splash');
    if (splash) setTimeout(() => { splash.style.opacity = '0'; setTimeout(() => splash.remove(), 320); }, 900);
    const slides = $$('[data-slide]');
    const dots = $$('[data-dots] span');
    const next = $('[data-onboard-next]');
    let i = 0;
    function show(n) {
      i = n;
      slides.forEach((s, k) => { s.hidden = k !== n; });
      dots.forEach((d, k) => d.classList.toggle('is-active', k === n));
      next.innerHTML = '';
      next.append(n === slides.length - 1 ? 'Créer mon compte' : 'Suivant', KiyaDS.icon('arrow-right'));
    }
    next.addEventListener('click', () => (i < slides.length - 1 ? show(i + 1) : go(body.dataset.next)));
    let x0 = null;
    const zone = $('.k-onboard');
    zone.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    zone.addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (dx < -40 && i < slides.length - 1) show(i + 1);
      if (dx > 40 && i > 0) show(i - 1);
    });
  }

  /* ---------- Connexion par téléphone ---------- */
  function login() {
    const form = $('[data-login-form]');
    const phone = $('input[type="tel"]', form);
    const terms = $('input[name="terms"]', form);
    const status = $('[data-login-status]');
    function submit(e) {
      if (e) e.preventDefault();
      const d = digits(phone.value);
      phone.closest('.k-field').classList.remove('k-field--error');
      if (d.length !== 10) {
        phone.closest('.k-field').classList.add('k-field--error');
        KiyaApp.say(status, 'Saisissez un numéro à 10 chiffres, par exemple 01 97 00 00 00.', true);
        phone.focus();
        return;
      }
      if (terms && !terms.checked) { KiyaApp.say(status, 'Acceptez les conditions pour continuer.', true); terms.focus(); return; }
      sessionStorage.setItem('kiya-login-phone', d);
      KiyaApp.say(status, '');
      go(body.dataset.next);
    }
    form.addEventListener('submit', submit);
    $('[data-login-submit]').addEventListener('click', submit);
  }

  /* ---------- Code de vérification ---------- */
  function otp() {
    const form = $('[data-otp-form]');
    const box = $('.k-otp', form);
    const status = $('[data-otp-status]');
    const saved = sessionStorage.getItem('kiya-login-phone');
    if (saved && $('[data-otp-phone]')) $('[data-otp-phone]').textContent = '+229 ' + saved.replace(/(\d{2})(?=\d)/g, '$1 ');
    const left = $('[data-otp-left]');
    const resend = $('[data-otp-resend]');
    const timer = $('[data-otp-timer]');
    let remain = 45, tick;
    function countdown() {
      remain = 45; resend.disabled = true; timer.hidden = false;
      clearInterval(tick);
      tick = setInterval(() => {
        remain--;
        left.textContent = '0:' + String(Math.max(remain, 0)).padStart(2, '0');
        if (remain <= 0) { clearInterval(tick); resend.disabled = false; timer.hidden = true; }
      }, 1000);
    }
    countdown();
    resend.addEventListener('click', () => { countdown(); toast('Nouveau code envoyé (simulation).', { type: 'success' }); });
    const code = () => $$('input', box).map((x) => x.value).join('');
    function check() {
      const c = code();
      box.classList.remove('k-otp--error', 'k-otp--success');
      if (c.length !== 6) { KiyaApp.say(status, 'Saisissez les 6 chiffres du code.', true); return; }
      if (c === '000000') {
        box.classList.add('k-otp--error');
        KiyaApp.say(status, 'Code incorrect. Vérifiez le SMS ou demandez un nouveau code. 2 essais restants.', true);
        return;
      }
      box.classList.add('k-otp--success');
      KiyaApp.say(status, 'Code vérifié.');
      setTimeout(() => go(body.dataset.next), 450);
    }
    box.addEventListener('k-complete', check);
    form.addEventListener('submit', (e) => { e.preventDefault(); check(); });
    $('[data-otp-submit]').addEventListener('click', check);
  }

  /* ---------- Choix du profil ---------- */
  function profileType() {
    const cont = $('[data-profile-continue]');
    $('[data-profile-choice]').addEventListener('k-select', (e) => {
      const p = e.target.closest('[data-profile]').dataset.profile;
      $$('[data-profile-fields]').forEach((f) => { f.hidden = f.dataset.profileFields !== p; });
      cont.href = cont.dataset[p];
    });
  }

  /* ---------- Paiement Mobile Money ---------- */
  function payment() {
    let tick;
    function state(s) {
      $$('[data-pay-state]').forEach((x) => { x.hidden = x.dataset.payState !== s; });
      $$('[data-pay-show]').forEach((x) => { x.hidden = x.dataset.payShow !== s; });
      const title = $('.k-appbar__title');
      if (title && title.firstChild) title.firstChild.textContent = { choose: 'Paiement', pending: 'En attente de validation', failed: 'Paiement échoué', success: 'Paiement réussi' }[s];
      clearInterval(tick);
      if (s === 'pending') {
        let t = 90;
        const left = $('[data-pay-left]'), bar = $('[data-pay-progress]');
        tick = setInterval(() => {
          t--;
          left.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
          bar.style.width = (t / 90 * 100) + '%';
          if (t === 84) state('success');
          if (t <= 0) state('failed');
        }, 1000);
      }
      $('.k-scroll').scrollTop = 0;
    }
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pay-go]');
      if (b) state(b.dataset.payGo);
    });
    $('[data-k-single]').addEventListener('k-select', (e) => {
      const name = $('.k-title', e.target.closest('.k-choice'))?.textContent;
      $$('[data-pay-state="pending"] .k-body, [data-pay-state="failed"] dd').forEach((n) => {
        n.innerHTML = n.innerHTML.replace(/MTN MoMo|Moov Money|Celtiis Cash/g, name);
      });
    });
    const initial = new URLSearchParams(location.search).get('etat');
    state(['pending', 'failed', 'success'].includes(initial) ? initial : 'choose');
  }

  /* ---------- Historique client ---------- */
  async function history() {
    const list = $('[data-live-list]');
    const label = $('[data-live-label]');
    let rows = [];
    try { if (window.Kiya) rows = await Kiya.list('client'); } catch (_) { rows = []; }
    const active = rows.filter((d) => !['handed_over', 'returned'].includes(d.status?.parcel) || d.status?.validation === 'pending');
    list.replaceChildren(...active.map((d) => {
      const st = KiyaApp.parcelState(d);
      return KiyaApp.el('a', { class: 'k-item', href: KiyaApp.route('../client-order-detail/DetailCommande.html', 'ref', d.reference), 'data-cat': 'active', 'data-search': d.reference + ' ' + d.item + ' ' + (d.recipient?.address || '') },
        KiyaApp.el('span', { class: 'k-item__icon k-item__icon--accent' }, KiyaDS.icon('bike')),
        KiyaApp.el('span', { class: 'k-item__body' },
          KiyaApp.el('span', { class: 'k-item__title', text: d.item + ' · ' + d.reference }),
          KiyaApp.el('span', { class: 'k-item__sub', text: (d.pickup || '') + ' → ' + (d.recipient?.address || '') })),
        KiyaApp.el('span', { class: 'k-stack', style: '--k-gap:4px;align-items:flex-end;flex:none' }, KiyaApp.badge(st, true), KiyaApp.el('span', { class: 'k-caption k-num', text: KiyaApp.money(d.amount) })));
    }));
    label.hidden = list.hidden = !active.length;
    if (active.length) { list.setAttribute('data-group', ''); }
  }

  /* ---------- Détail de commande ---------- */
  const PAST = {
    'KY-00231': { item: 'Repas · Maquis Le Cotonois', pick: 'Ganhi, Av. Steinmetz', drop: 'Haie Vive, Rue 312', date: 'Hier · 19:42', courier: 'Moussa Kora', amount: '1 500 FCFA', mode: 'Mobile Money', state: 'done',
      steps: [['Commande créée', '19:05'], ['Livreur affecté', '19:07'], ['Retrait confirmé par QR', '19:18'], ['Remise confirmée par QR', '19:42']] },
    'KY-00224': { item: 'Documents administratifs', pick: 'Cadjèhoun, Bd de la Marina', drop: 'Akpakpa, Carrefour Sègbèya', date: '04/12 · 11:05', courier: 'Fidèle Agossou', amount: '1 200 FCFA', mode: 'Espèces', state: 'done',
      steps: [['Commande créée', '10:22'], ['Livreur affecté', '10:25'], ['Retrait confirmé par QR', '10:38'], ['Remise confirmée par code', '11:05']] },
    'KY-00219': { item: 'Vêtements', pick: 'Fidjrossè, Rue des Cocotiers', drop: 'Étoile Rouge', date: '02/12 · 16:20', courier: '', amount: '0 FCFA', mode: 'Mobile Money · remboursé', state: 'cancel',
      steps: [['Commande créée', '16:02'], ['Annulée par vous avant affectation', '16:20']] },
    'KY-00207': { item: 'Médicaments · Pharmacie Camp Guézo', pick: 'Ganhi', drop: 'Cadjèhoun', date: '28/11 · 09:30', courier: 'Moussa Kora', amount: '1 000 FCFA', mode: 'Mobile Money', state: 'done',
      steps: [['Commande créée', '08:51'], ['Livreur affecté', '08:53'], ['Retrait confirmé par QR', '09:04'], ['Remise confirmée par QR', '09:30']] }
  };
  function tlItem(title, t, i, n) {
    return KiyaApp.el('li', { class: 'k-tl ' + (i === n - 1 ? 'is-current' : 'is-done') },
      KiyaApp.el('span', { class: 'k-tl__mark' }, KiyaDS.icon('check')),
      KiyaApp.el('span', { class: 'k-tl__title', text: title }),
      KiyaApp.el('time', { class: 'k-tl__time', text: t }));
  }
  function badgeOf(kind, icon, text) {
    const b = KiyaApp.el('span', { class: 'k-badge k-badge--' + kind });
    b.append(KiyaDS.icon(icon), text);
    return b;
  }
  async function orderDetail() {
    const ref = new URLSearchParams(location.search).get('ref') || 'KY-00231';
    const set = (sel, v) => { const n = $(sel); if (n) n.textContent = v; };
    const past = PAST[ref];
    if (past) {
      set('[data-od-ref]', ref); set('[data-od-date]', past.date); set('[data-od-item]', past.item);
      set('[data-od-pick]', past.pick); set('[data-od-drop]', past.drop);
      $('[data-od-badge]').replaceChildren(past.state === 'done' ? badgeOf('done', 'circle-check', 'Livrée') : badgeOf('error', 'circle-x', 'Annulée'));
      const steps = past.steps;
      $('[data-od-timeline]').replaceChildren(...steps.map((s, i) => tlItem(s[0], s[1], i, steps.length)).reverse());
      if (past.courier) { set('[data-od-courier]', past.courier); set('[data-od-avatar]', KiyaApp.initials(past.courier)); }
      else $('[data-od-courier]').closest('.k-card').hidden = true;
      $('[data-od-pay]').replaceChildren(...[['Course', past.amount], ['Mode', past.mode], ['État', past.state === 'done' ? 'Payé' : 'Remboursé']].map(([a, b]) => KiyaApp.el('div', {}, KiyaApp.el('dt', { text: a }), KiyaApp.el('dd', { text: b }))));
      if (past.state !== 'done') $('[data-od-rate]').hidden = true;
      return;
    }
    if (!window.Kiya) return;
    try {
      const d = await Kiya.get(ref, 'client');
      const st = KiyaApp.parcelState(d);
      set('[data-od-ref]', d.reference); set('[data-od-item]', d.item);
      set('[data-od-date]', KiyaApp.dateTime(d.history?.[0]?.time || d.history?.[0]?.at));
      set('[data-od-pick]', d.pickup); set('[data-od-drop]', d.recipient?.address || '');
      $('[data-od-badge]').replaceChildren(KiyaApp.badge(st, true));
      $('[data-od-timeline]').replaceChildren(...KiyaApp.historyList(d.history));
      if (d.courierName) { set('[data-od-courier]', d.courierName); set('[data-od-avatar]', KiyaApp.initials(d.courierName)); }
      else { $('[data-od-courier]').closest('.k-card').hidden = true; }
      const done = d.status?.parcel === 'handed_over';
      $('[data-od-track]').hidden = done;
      $('[data-od-track]').href = KiyaApp.route('../client-live-tracking/SuiviEnDirect.html', 'ref', d.reference);
      $('[data-od-rate]').hidden = !done;
      $('[data-od-pay]').replaceChildren(...[['Course', KiyaApp.money(d.amount)], ['Mode', d.payment === 'cash' ? 'Espèces à la livraison' : 'Mobile Money'], ['État', d.paymentState === 'verified' ? 'Payé' : 'À encaisser']].map(([a, b]) => KiyaApp.el('div', {}, KiyaApp.el('dt', { text: a }), KiyaApp.el('dd', { text: b }))));
    } catch (err) {
      toast(KiyaApp.errorMessage(err), { type: 'error' });
    }
  }

  /* ---------- Notation ---------- */
  function rating() {
    const labels = { 1: 'Très décevant', 2: 'Décevant', 3: 'Correct', 4: 'Bien', 5: 'Excellent' };
    const form = $('[data-rating-form]');
    form.addEventListener('change', (e) => { if (e.target.name === 'score') $('[data-rating-label]').textContent = labels[e.target.value]; });
    $('[data-rating-submit]').addEventListener('click', () => {
      const s = $('input[name="score"]:checked', form);
      if (!s) { KiyaApp.say($('[data-rating-status]'), 'Choisissez une note de 1 à 5 étoiles.', true); return; }
      $$('[data-rating-step="rate"]').forEach((x) => { x.hidden = true; });
      $('[data-rating-step="done"]').hidden = false;
      $('[data-rating-submit]').hidden = true;
      $('[data-rating-home]').hidden = false;
    });
  }

  /* ---------- Notifications ---------- */
  function notifications() {
    const btn = $('[data-notif-read]');
    if (!btn) return;
    const update = () => {
      const n = $$('.k-item.is-unread').length;
      const c = $('[data-notif-count]');
      if (c) c.textContent = n ? n + (n > 1 ? ' non lues' : ' non lue') : 'Tout est lu';
      btn.disabled = !n;
    };
    btn.addEventListener('click', () => { $$('.k-item.is-unread').forEach((x) => x.classList.remove('is-unread')); update(); toast('Notifications marquées comme lues.', { type: 'success' }); });
    update();
  }

  /* ---------- Connexion livreur / admin (téléphone + code ou identifiants) ---------- */
  function twoStep() {
    const s1 = $('[data-step="1"]'), s2 = $('[data-step="2"]');
    const status = $('[data-auth-status]');
    $('[data-step-next]')?.addEventListener('click', (e) => {
      e.preventDefault();
      const phone = $('input[type="tel"]', s1);
      if (phone && digits(phone.value).length !== 10) { KiyaApp.say(status, 'Saisissez un numéro à 10 chiffres.', true); phone.focus(); return; }
      KiyaApp.say(status, '');
      s1.hidden = true; s2.hidden = false;
      $$('[data-step-btn]').forEach((b) => { b.hidden = b.dataset.stepBtn !== '2'; });
      $('.k-otp input', s2)?.focus();
    });
    $('[data-step-back]')?.addEventListener('click', () => {
      s1.hidden = false; s2.hidden = true;
      $$('[data-step-btn]').forEach((b) => { b.hidden = b.dataset.stepBtn !== '1'; });
    });
    const box = $('.k-otp', s2);
    function check() {
      const c = $$('input', box).map((x) => x.value).join('');
      box.classList.remove('k-otp--error');
      if (c.length !== 6) { KiyaApp.say(status, 'Saisissez les 6 chiffres du code.', true); return; }
      if (c === '000000') { box.classList.add('k-otp--error'); KiyaApp.say(status, 'Code incorrect. 2 essais restants.', true); return; }
      box.classList.add('k-otp--success');
      setTimeout(() => go(body.dataset.next), 400);
    }
    box?.addEventListener('k-complete', check);
    $('[data-step-submit]')?.addEventListener('click', check);
  }

  function adminLogin() {
    const form = $('[data-admin-login]');
    const status = $('[data-auth-status]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = form.elements.email.value.trim();
      const pw = form.elements.password.value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) { KiyaApp.say(status, 'Saisissez une adresse e-mail professionnelle valide.', true); form.elements.email.focus(); return; }
      if (pw.length < 8) { KiyaApp.say(status, 'Le mot de passe compte au moins 8 caractères.', true); form.elements.password.focus(); return; }
      if (/invite|guest/i.test(id)) { go('../admin-access-denied/AccesRefuse.html'); return; }
      $('[data-admin-step="1"]').hidden = true;
      $('[data-admin-step="2"]').hidden = false;
      $('[data-admin-step="2"] .k-otp input')?.focus();
    });
    const box = $('[data-admin-step="2"] .k-otp');
    function check() {
      const c = $$('input', box).map((x) => x.value).join('');
      if (c.length !== 6) { KiyaApp.say(status, 'Saisissez les 6 chiffres de votre application d’authentification.', true); return; }
      box.classList.add('k-otp--success');
      setTimeout(() => go(body.dataset.next), 400);
    }
    box.addEventListener('k-complete', check);
    $('[data-admin-verify]').addEventListener('click', check);
    $('[data-toggle-pw]')?.addEventListener('click', (e) => {
      const pw = form.elements.password;
      const show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      e.currentTarget.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
      e.currentTarget.replaceChildren(KiyaDS.icon(show ? 'eye-off' : 'eye'));
    });
  }

  /* ---------- Collecte du colis : navigation pas à pas ---------- */
  function pickupNav() {
    const steps = $$('[data-nav-step]');
    if (!steps.length) return;
    let i = 0;
    const banner = $('[data-nav-banner]');
    function show() {
      const s = steps[i];
      $('[data-nav-text]').textContent = s.dataset.text;
      $('[data-nav-dist]').textContent = s.dataset.dist;
      $('[data-nav-icon]').replaceChildren(KiyaDS.icon(s.dataset.icon || 'arrow-up'));
      steps.forEach((x, k) => x.classList.toggle('is-current', k === i));
      const map = $('[data-k-map]');
      if (map && window.KiyaDS.drawMap) { map.dataset.kProgress = String((i + 1) / (steps.length + 1)); KiyaDS.drawMap(map); }
      $('[data-nav-eta]').textContent = s.dataset.eta;
    }
    $('[data-nav-next]').addEventListener('click', () => {
      if (i < steps.length - 1) { i++; show(); }
      else { banner.classList.add('is-arrived'); $('[data-nav-arrived]').hidden = false; $('[data-nav-next]').hidden = true; }
    });
    show();
  }

  /* ---------- Fenêtres admin ---------- */
  function adminRefund() {
    const modal = $('#refund-modal');
    if (!modal) return;
    let row = null;
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-refund]');
      if (!b) return;
      row = b.closest('tr');
      $('[data-refund-ref]', modal).textContent = b.dataset.refund;
      $('[data-refund-amount]', modal).textContent = b.dataset.amount;
      modal.querySelector('textarea').value = '';
      KiyaApp.say($('[data-refund-status]', modal), '');
      KiyaDS.open('refund-modal');
    });
    $('[data-refund-confirm]', modal).addEventListener('click', () => {
      const note = modal.querySelector('textarea').value.trim();
      if (note.length < 10) { KiyaApp.say($('[data-refund-status]', modal), 'Expliquez le motif en au moins 10 caractères. Il est conservé dans le journal d’audit.', true); modal.querySelector('textarea').focus(); return; }
      KiyaDS.close(modal);
      if (row) {
        const cell = row.querySelector('[data-state-cell]');
        if (cell) cell.replaceChildren(badgeOf('sync', 'refresh-cw', 'Remboursement lancé'));
        const btn = row.querySelector('[data-refund]');
        if (btn) btn.disabled = true;
      }
      toast('Remboursement enregistré. Il apparaîtra dans le journal d’audit.', { type: 'success' });
    });
  }

  function adminDrawer() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-detail]');
      if (!b) return;
      const d = JSON.parse(b.dataset.detail);
      const panel = $('#detail-panel');
      if (!panel) return;
      $$('[data-d]', panel).forEach((n) => { if (d[n.dataset.d] !== undefined) n.textContent = d[n.dataset.d]; });
      const av = $('[data-d-avatar]', panel);
      if (av) av.textContent = KiyaApp.initials(d.name);
      $$('tr.is-selected').forEach((r) => r.classList.remove('is-selected'));
      b.closest('tr')?.classList.add('is-selected');
      panel.hidden = false;
      $('[data-detail-empty]') && ($('[data-detail-empty]').hidden = true);
    });
  }

  function adminSettings() {
    const form = $('[data-settings-form]');
    if (!form) return;
    const bar = $('[data-save-bar]');
    form.addEventListener('input', () => { bar.hidden = false; });
    form.addEventListener('change', () => { bar.hidden = false; });
    form.addEventListener('submit', (e) => { e.preventDefault(); bar.hidden = true; toast('Paramètres enregistrés. Modification ajoutée au journal d’audit.', { type: 'success' }); });
    $('[data-save-cancel]')?.addEventListener('click', () => { form.reset(); bar.hidden = true; });
  }

  function adminReports() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-export]');
      if (!b) return;
      const fmt = b.dataset.export;
      b.disabled = true;
      const old = b.innerHTML;
      b.textContent = 'Préparation…';
      setTimeout(() => {
        b.disabled = false; b.innerHTML = old; KiyaDS.renderIcons && KiyaDS.renderIcons(b);
        toast('Export ' + fmt + ' prêt (simulation : aucun fichier n’est créé).', { type: 'success' });
        const list = $('[data-export-list]');
        if (list) {
          const now = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' }).format(new Date());
          list.prepend(KiyaApp.el('div', { class: 'k-item' },
            KiyaApp.el('span', { class: 'k-item__icon' }, KiyaDS.icon('file-text')),
            KiyaApp.el('span', { class: 'k-item__body' }, KiyaApp.el('span', { class: 'k-item__title', text: 'Rapport ' + ($('[data-report-period]')?.selectedOptions[0]?.text || '') + ' · ' + fmt }), KiyaApp.el('span', { class: 'k-item__sub', text: 'Aujourd’hui · ' + now + ' · Adjovi Béatrice' })),
            badgeOf('done', 'circle-check', 'Prêt')));
        }
      }, 900);
    });
  }

  /* ---------- Livreur : disponibilité sur le profil ---------- */
  function courierProfile() {
    const sw = $('[data-availability]');
    if (!sw) return;
    sw.addEventListener('change', () => {
      $('[data-availability-label]').textContent = sw.checked ? 'Disponible' : 'Indisponible';
      toast(sw.checked ? 'Vous recevez de nouveau des missions.' : 'Vous ne recevez plus de nouvelles missions.', { type: sw.checked ? 'success' : 'info' });
    });
  }

  /* ---------- Revenus : périodes ---------- */
  function earnings() {
    const seg = $('[data-earn-period]');
    if (!seg) return;
    const DATA = {
      jour: ['18 500 FCFA', '9 courses', '2 050 FCFA', 'Aujourd’hui'],
      semaine: ['92 500 FCFA', '46 courses', '2 010 FCFA', 'Semaine du 1er au 7 déc.'],
      mois: ['312 000 FCFA', '158 courses', '1 975 FCFA', 'Décembre 2026']
    };
    seg.addEventListener('k-select', (e) => {
      const d = DATA[e.target.dataset.value];
      if (!d) return;
      ['total', 'count', 'avg', 'period'].forEach((k, i) => { const n = $(`[data-earn="${k}"]`); if (n) n.textContent = d[i]; });
      $$('[data-earn-chart]').forEach((c) => { c.hidden = c.dataset.earnChart !== e.target.dataset.value; });
    });
  }

  const SCREENS = {
    onboarding, login, otp, 'profile-type': profileType, payment, history, 'order-detail': orderDetail,
    rating, notifications, 'courier-login': twoStep, 'admin-login': adminLogin, 'pickup-nav': pickupNav,
    'courier-profile': courierProfile, earnings,
    'admin-payments': adminRefund, 'admin-clients': adminDrawer,
    'admin-settings': adminSettings, 'admin-reports': adminReports
  };
  function start() {
    try { SCREENS[screen] && SCREENS[screen](); } catch (err) { console.error(err); }
    $$('[data-list-search]').forEach((i) => filterList(i.dataset.listSearch));
    if (screen === 'notifications' || screen === 'partner-notifications') notifications();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
