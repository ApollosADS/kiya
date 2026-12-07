/* KIYA Client — accueil particulier, espace entreprise, création et suivi.
   Reprend la logique de démonstration de kiya-client.js avec les composants v2. */
(() => {
  'use strict';
  const main = document.querySelector('[data-client-view]');
  if (!main) return;
  const api = window.Kiya;
  const A = window.KiyaApp;
  const $ = (id) => document.getElementById(id);
  const { el } = A;

  const riskHelp = {
    standard: 'Une confirmation différée est possible après remise déclarée et collecte de preuves.',
    intermediate: 'Une remise sans code ou QR nécessite des preuves renforcées.',
    high: 'Un QR, un code valide ou une autorisation supervisée est nécessaire.',
    financial: 'La réception et l’encaissement font l’objet de contrôles séparés.'
  };
  const isActive = (d) => ['waiting', 'collected', 'in_transit'].includes(d.status.parcel);

  /* ====================================================================
     Création d'une livraison (3 étapes)
     ==================================================================== */
  function initCreate() {
    const form = $('client-delivery-form');
    const params = new URLSearchParams(location.search);
    const panels = [...form.querySelectorAll('[data-step]')];
    const steps = [...document.querySelectorAll('#client-stepper .k-step')];
    const next = $('client-create-next');
    const submit = $('client-create-submit');
    const back = $('client-create-back');
    const total = $('estimated-total');
    const pickup = $('delivery-pickup');
    const destination = $('delivery-destination');
    const phone = $('recipient-phone');
    const backup = $('recipient-backup');
    const risk = $('delivery-risk');
    const cash = $('delivery-cash');
    const cashField = $('delivery-cash-field');
    const payments = $('payment-methods');
    const services = $('service-choice');
    let step = 1;
    let previousRisk = 'standard';

    // Contexte entreprise
    if (params.get('sender') === 'partenaire') {
      back.href = back.dataset.partnerUrl;
      back.setAttribute('aria-label', 'Retour à l’espace entreprise');
      $('sender-context').hidden = false;
      document.querySelector('.k-appbar__sub').textContent = 'Envoi professionnel · Maquis Le Cotonois';
    }
    if (params.has('pickup')) pickup.value = params.get('pickup');
    if (params.has('delivery')) destination.value = params.get('delivery');

    // Tarifs
    const base = Math.max(1000, Number(params.get('base')) || 1000);
    const parcelExtra = Number(params.get('parcel')) || 0;
    const prices = { standard: base + parcelExtra, express: base + parcelExtra + 500 };
    $('service-express-price').textContent = A.money(prices.express);
    $('service-standard-price').textContent = A.money(prices.standard);
    const selected = (group, attr) => group.querySelector('[aria-checked="true"]')?.dataset[attr];
    if (params.get('service') === '0') {
      services.querySelectorAll('.k-choice').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.service === 'standard')));
    }

    function updateTotal() {
      const amount = prices[selected(services, 'service')] || prices.express;
      total.dataset.amount = String(amount);
      total.textContent = A.money(amount);
    }

    function updatePayment() {
      const collecting = selected(payments, 'payment') === 'cash';
      cashField.hidden = !collecting;
      cash.required = collecting;
      cash.disabled = !collecting;
      if (collecting) {
        if (risk.value !== 'financial') previousRisk = risk.value;
        risk.value = 'financial';
      } else if (risk.value === 'financial') risk.value = previousRisk;
      risk.disabled = collecting;
      $('delivery-risk-help').textContent = riskHelp[risk.value];
    }

    services.addEventListener('k-select', () => { updateTotal(); updateRecap(); });
    payments.addEventListener('k-select', () => { updatePayment(); updateRecap(); });
    risk.addEventListener('change', () => {
      if (risk.value === 'financial') {
        payments.querySelector('[data-payment="cash"]').click();
      } else {
        previousRisk = risk.value;
        $('delivery-risk-help').textContent = riskHelp[risk.value];
      }
    });

    function validatePhone(field) {
      const digits = field.value.replace(/[^\d]/g, '');
      const ok = !field.value || (/^[+\d().\s-]+$/.test(field.value) && digits.length >= 8 && digits.length <= 15);
      field.setCustomValidity(ok ? '' : 'Saisissez un numéro de téléphone valide.');
    }
    for (const f of [phone, backup]) f.addEventListener('input', () => f.setCustomValidity(''));

    // Récapitulatif (étape 3)
    function updateRecap() {
      const service = selected(services, 'service') === 'standard' ? 'Standard · 45–60 min' : 'Express · 20–30 min';
      const pay = selected(payments, 'payment') === 'cash' ? 'À la livraison' : 'Mobile Money';
      const rows = [
        ['Collecte', pickup.value || '—'], ['Destination', destination.value || '—'],
        ['Destinataire', [$('recipient-name').value, phone.value].filter(Boolean).join(' · ') || '—'],
        ['Colis', $('delivery-item').value || '—'], ['Service', service], ['Paiement', pay]
      ];
      $('client-recap').replaceChildren(...rows.map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v }))));
    }

    // Navigation entre étapes
    function show(n) {
      step = n;
      panels.forEach((p) => { p.hidden = Number(p.dataset.step) !== n; });
      steps.forEach((s, i) => {
        s.classList.toggle('is-done', i < n - 1);
        s.classList.toggle('is-current', i === n - 1);
        if (i === n - 1) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      });
      next.hidden = n === panels.length;
      submit.hidden = n !== panels.length;
      if (n === panels.length) updateRecap();
      main.scrollTo({ top: 0, behavior: 'smooth' });
      const first = panels[n - 1].querySelector('h2');
      if (first) { first.setAttribute('tabindex', '-1'); first.focus({ preventScroll: true }); }
    }

    function stepValid(n) {
      const panel = panels[n - 1];
      if (n === 2) { validatePhone(phone); validatePhone(backup); }
      const fields = [...panel.querySelectorAll('input, select, textarea')].filter((f) => !f.disabled && !f.closest('[hidden]'));
      const bad = fields.find((f) => !f.checkValidity());
      if (bad) { bad.reportValidity(); return false; }
      return true;
    }

    next.addEventListener('click', () => { if (stepValid(step)) show(step + 1); });
    back.addEventListener('click', (e) => {
      if (step > 1) { e.preventDefault(); show(step - 1); }
    });
    steps.forEach((s, i) => s.addEventListener('click', () => {
      if (i + 1 < step) show(i + 1);
    }));

    // Exemple fictif
    const example = $('client-create-example');
    example.addEventListener('click', () => {
      if (!pickup.value || pickup.value === pickup.defaultValue) pickup.value = 'Ganhi, Cotonou';
      destination.value ||= 'Haie Vive, Cotonou';
      $('recipient-name').value = 'Destinataire Démo';
      phone.value = '+229 01 00 00 25 81';
      backup.value = '+229 01 00 00 00 02';
      phone.setCustomValidity('');
      backup.setCustomValidity('');
      $('recipient-directions').value = 'Portail bleu du scénario de démonstration.';
      $('delivery-item').value = 'Enveloppe fictive';
      if (!cash.disabled) cash.value = '1500';
      KiyaDS.toast('Exemple fictif chargé', { type: 'success' });
    });

    // Envoi
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (step !== panels.length) { if (stepValid(step)) show(step + 1); return; }
      for (let n = 1; n <= panels.length; n++) {
        panels.forEach((p) => { p.hidden = Number(p.dataset.step) !== n; });
        if (!stepValid(n)) { show(n); stepValid(n); return; }
      }
      show(panels.length);
      if (!api) { A.say('client-create-status', A.SERVICE_HELP, true); return; }
      const payment = selected(payments, 'payment');
      const amount = payment === 'cash' ? Number(cash.value) : Number(total.dataset.amount);
      submit.disabled = true;
      submit.setAttribute('aria-busy', 'true');
      A.say('client-create-status', 'Préparation de votre livraison…');
      try {
        const result = await api.create({
          item: $('delivery-item').value.trim(),
          pickup: pickup.value.trim(),
          recipient: {
            name: $('recipient-name').value.trim(), phone: phone.value.trim(), backupPhone: backup.value.trim(),
            address: destination.value.trim(), directions: $('recipient-directions').value.trim()
          },
          risk: risk.value, payment, amount
        });
        const delivery = result.delivery ?? result;
        if (!delivery.reference) throw new Error('La référence de la livraison est indisponible.');
        location.href = A.route(submit.dataset.trackingUrl, 'ref', delivery.reference);
      } catch (error) {
        A.say('client-create-status', A.errorMessage(error), true);
        KiyaDS.toast(A.errorMessage(error), { type: 'error' });
        submit.disabled = false;
        submit.removeAttribute('aria-busy');
      }
    });

    initPicker();
    updateTotal();
    updatePayment();
    show(1);
    submit.disabled = false;
  }

  /* Choix d'une adresse sur la carte (panneau du bas) */
  function initPicker() {
    const sheet = $('address-picker');
    if (!sheet) return;
    const map = sheet.querySelector('.k-map');
    const list = $('address-picker-list');
    const title = $('address-picker-title');
    const landmarks = [
      { label: 'Haie Vive', address: 'Haie Vive, Cotonou', hint: 'Rue 312, quartier résidentiel', x: 30, y: 30 },
      { label: 'Étoile Rouge', address: 'Étoile Rouge, Cotonou', hint: 'Grand carrefour', x: 52, y: 22 },
      { label: 'Akpakpa', address: 'Akpakpa, Cotonou', hint: 'Rive est de la lagune', x: 88, y: 40 },
      { label: 'Ganhi', address: 'Ganhi, Cotonou', hint: 'Centre administratif', x: 64, y: 62 },
      { label: 'Cadjèhoun', address: 'Cadjèhoun, Cotonou', hint: 'Près de l’aéroport', x: 42, y: 56 },
      { label: 'Fidjrossè', address: 'Fidjrossè Plage, Cotonou', hint: 'Route des Pêches', x: 16, y: 74 }
    ];
    let input;
    let kind;

    function choose(landmark) {
      input.value = landmark.address;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      KiyaDS.close(sheet);
      KiyaDS.toast('Adresse de ' + kind + ' : ' + landmark.address, { type: 'success' });
    }

    landmarks.forEach((l) => {
      map.append(el('button', { type: 'button', class: 'k-map-pick', style: '--x:' + l.x + '%;--y:' + l.y + '%', onclick: () => choose(l), text: l.label }));
      list.append(el('button', { type: 'button', class: 'k-item', onclick: () => choose(l) },
        el('span', { class: 'k-item__icon', icon: 'map-pin' }),
        el('span', { class: 'k-item__body' }, el('span', { class: 'k-item__title', text: l.label }), el('span', { class: 'k-item__sub', text: l.hint })),
        el('span', { class: 'k-item__end', icon: 'chevron-right' })));
    });

    document.querySelectorAll('[data-address-picker]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        input = $(trigger.dataset.addressPicker);
        kind = trigger.dataset.addressKind;
        title.textContent = kind === 'collecte' ? 'Point de collecte' : 'Destination';
        KiyaDS.open(sheet);
      });
    });
  }

  /* ====================================================================
     Listes (accueil particulier et espace entreprise)
     ==================================================================== */
  function orderItem(delivery) {
    const state = A.parcelState(delivery);
    return el('a', { class: 'k-item', href: A.route(main.dataset.trackingUrl, 'ref', delivery.reference) },
      el('span', { class: 'k-item__icon' + (isActive(delivery) ? ' k-item__icon--accent' : ''), icon: isActive(delivery) ? 'bike' : 'package-check' }),
      el('span', { class: 'k-item__body' },
        el('span', { class: 'k-item__title', text: delivery.recipient?.address || delivery.item || 'Colis' }),
        el('span', { class: 'k-item__sub k-num', text: ['#' + delivery.reference, A.day(delivery.createdAt), A.money(delivery.amount)].filter(Boolean).join(' · ') })),
      A.badge(state, true));
  }

  function showActive(delivery) {
    const card = $('client-active-order');
    if (!card) return;
    card.hidden = !delivery;
    if (!delivery) return;
    $('client-active-ref').textContent = '#' + delivery.reference;
    $('client-active-status').replaceChildren(A.badge(A.parcelState(delivery), true));
    $('client-active-drop').textContent = delivery.recipient?.address ? 'Vers ' + delivery.recipient.address : delivery.item;
    $('client-active-courier').textContent = delivery.courierName || 'Livreur en cours d’affectation';
    $('client-active-avatar').textContent = A.initials(delivery.courierName || 'K');
    $('client-active-link').href = A.route(main.dataset.trackingUrl, 'ref', delivery.reference);
    const map = card.querySelector('.k-map');
    if (map) setMapProgress(map, A.progress(delivery), Boolean(delivery.courierName) && delivery.status.parcel !== 'waiting');
  }

  async function renderList() {
    const display = $('client-list');
    const empty = $('client-list-empty');
    const toggle = $('client-list-toggle');
    const filters = $('client-filters');
    if (!api) {
      showActive(null);
      A.say('client-list-status', A.SERVICE_HELP, true);
      return;
    }
    try {
      const result = await api.list('client');
      const deliveries = result.deliveries ?? result;
      const partner = main.dataset.clientLayout === 'partner';
      const active = partner ? null : deliveries.find(isActive);
      let items = partner
        ? [...deliveries.filter(isActive), ...deliveries.filter((d) => !isActive(d))]
        : deliveries.filter((d) => d !== active);
      showActive(active);
      let expanded = false;
      let filter = 'all';
      const limit = partner ? 4 : 3;

      function draw() {
        const shown = items.filter((d) => filter === 'all' || (filter === 'active' ? isActive(d) : !isActive(d)));
        display.replaceChildren(...(expanded ? shown : shown.slice(0, limit)).map(orderItem));
        display.hidden = !shown.length;
        empty.hidden = Boolean(shown.length);
        toggle.hidden = shown.length <= limit;
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? 'Voir moins' : 'Tout voir';
      }

      if (filters) {
        const counts = { all: items.length, active: items.filter(isActive).length, done: items.filter((d) => !isActive(d)).length };
        filters.querySelectorAll('[data-filter]').forEach((chip) => {
          const count = chip.querySelector('.k-chip__count');
          if (count) count.textContent = counts[chip.dataset.filter];
          chip.addEventListener('click', () => { filter = chip.dataset.filter; expanded = false; draw(); });
        });
      }
      toggle.addEventListener('click', () => { expanded = !expanded; draw(); });
      draw();
      if (active && !items.length && $('historique')) $('historique').hidden = true;
      A.say('client-list-status', '');
    } catch (error) {
      showActive(null);
      A.say('client-list-status', A.errorMessage(error), true);
    }
  }

  /* ====================================================================
     Suivi en direct
     ==================================================================== */
  function setMapProgress(map, value, courierVisible) {
    map.setAttribute('data-k-progress', String(value));
    map.querySelector(':scope > .k-map__svg')?.remove();
    KiyaDS.drawMap(map);
    const dot = map.querySelector('.k-courier-dot');
    if (dot) dot.hidden = !courierVisible;
  }

  const stages = [['waiting', 'Commande confirmée', 'Préparez votre colis pour l’enlèvement.'],
    ['collected', 'Colis récupéré', 'Le livreur a scanné le QR de retrait.'],
    ['in_transit', 'En cours de livraison', 'Suivi GPS actif jusqu’à la remise.'],
    ['handed_over', 'Remise au destinataire', 'Confirmée par QR ou code de réception.']];
  const notes = {
    waiting: 'Préparez votre colis pour l’enlèvement.', collected: 'Votre colis a été récupéré.',
    in_transit: 'Votre colis est en cours d’acheminement.', handed_over: 'La remise est déclarée. La réception reste à confirmer.',
    not_delivered: 'La tentative de remise n’a pas abouti.', returned: 'Le retour du colis a été enregistré.'
  };

  function showProgress(delivery) {
    const { parcel, validation } = delivery.status;
    const phase = notes[parcel] ? parcel : 'waiting';
    const failed = phase === 'not_delivered' || phase === 'returned';
    const list = failed
      ? [stages[0], ['not_delivered', 'Non remis', 'La tentative a été enregistrée.'], ...(phase === 'returned' || delivery.returnNeeded ? [['returned', 'Retour', 'Le colis revient au point de collecte.']] : [])]
      : stages;
    const current = list.findIndex(([v]) => v === phase);
    const doneAll = phase === 'handed_over' && validation === 'confirmed';
    $('client-progress').replaceChildren(...list.map(([, label, sub], i) => {
      const state = i < current || (doneAll && i === current) ? 'is-done' : i === current ? 'is-current' : 'is-todo';
      const icon = state === 'is-done' ? 'check' : state === 'is-current' ? (phase === 'in_transit' ? 'bike' : failed ? 'circle-alert' : 'circle-dot') : null;
      return el('li', { class: 'k-tl ' + state, 'aria-current': state === 'is-current' ? 'step' : null },
        el('span', { class: 'k-tl__mark' }, icon ? KiyaDS.icon(icon) : null),
        el('span', { class: 'k-tl__title', text: label }),
        el('span', { class: 'k-tl__sub', text: sub }));
    }));
    let guidance = notes[phase];
    if (phase === 'not_delivered' && delivery.returnNeeded) guidance = 'Le colis n’a pas été remis. Le retour est prévu.';
    if (doneAll) guidance = 'Le destinataire a confirmé la réception.';
    if (phase === 'handed_over' && validation === 'disputed') guidance = 'La confirmation de réception est contestée.';
    $('client-track-step').replaceChildren(A.badge(A.parcelState(delivery)));
    $('client-track-guidance').textContent = guidance;
    const last = delivery.history?.at(-1);
    const updated = A.dateTime(last?.time || last?.at || delivery.updatedAt);
    $('client-track-updated').textContent = updated ? 'Mis à jour ' + updated : '';
    // Carte
    const map = $('client-track-map');
    const moving = ['collected', 'in_transit'].includes(phase);
    setMapProgress(map, A.progress(delivery), moving);
    $('client-track-gps').hidden = !moving;
    $('client-track-eta').hidden = !moving;
    $('client-track-eta-value').textContent = phase === 'collected' ? '24 min' : '12 min';
  }

  function showTracking(delivery) {
    $('client-track-reference').textContent = '#' + delivery.reference;
    showProgress(delivery);
    const name = delivery.courierName;
    $('client-track-courier').textContent = name || 'Livreur à affecter';
    $('client-track-avatar').textContent = name ? A.initials(name) : '…';
    $('client-track-courier-sub').textContent = name ? 'Moto KIYA · Cotonou' : 'KIYA Control affecte un livreur disponible';
    main.querySelectorAll('[data-client-contact]').forEach((b) => { b.hidden = !name; });
    $('client-track-summary').textContent = delivery.item || 'Colis';
    $('client-track-route-pick').textContent = delivery.pickup || '—';
    $('client-track-route-drop').textContent = delivery.recipient?.address || '—';
    const payLabels = { pending: 'En attente', collected: 'Encaissé, à vérifier', verified: 'Payé' };
    const isCash = delivery.payment === 'cash';
    $('client-cycles').replaceChildren(
      el('div', {}, el('dt', { text: 'Colis' }), el('dd', { text: delivery.item || 'Colis' })),
      el('div', {}, el('dt', { text: 'Destinataire' }), el('dd', { text: delivery.recipient?.name || '—' })),
      el('div', {}, el('dt', { text: 'Réception' }), el('dd', { text: delivery.status.validation ? api.label('validation', delivery.status.validation) : 'En attente' })),
      el('div', {}, el('dt', { text: 'Paiement' }), el('dd', { text: (isCash ? 'À la livraison' : 'Mobile Money') + ' · ' + (payLabels[delivery.paymentState] || 'En attente') }))
    );
    $('client-pay-amount').textContent = A.money(delivery.amount);
    $('client-pay').hidden = isCash || delivery.paymentState === 'verified';
    $('client-history').replaceChildren(...A.historyList(delivery.history));
  }

  async function showAccess(delivery) {
    const access = await api.access(delivery.reference, 'client');
    // Lien destinataire
    const hasGuest = Boolean(access.guestToken);
    $('client-guest-card').hidden = !hasGuest;
    if (hasGuest) {
      const link = A.route(main.dataset.guestUrl, 'access', access.guestToken);
      $('client-guest-link').value = link;
      $('client-guest-preview').href = link;
    }
    $('client-sms').textContent = 'KIYA Livraison · Un colis vous est destiné. Référence ' + delivery.reference +
      '. Suivez-le et confirmez la réception avec votre lien KIYA. [Code réservé au destinataire]';
    // QR d'enlèvement
    const visible = delivery.status.parcel === 'waiting' && Boolean(access.pickupQr);
    $('client-pickup-card').hidden = !visible;
    if (visible) {
      $('client-pickup-token').value = access.pickupQr;
      try { await api.qr($('client-pickup-qr'), access.pickupQr); } catch { /* aperçu facultatif */ }
    }
  }

  function initTracking() {
    if (!api) { A.say('client-track-status', A.SERVICE_HELP, true); return; }
    const ref = api.reference();
    const refresh = $('client-refresh');
    const pay = $('client-pay');

    async function load() {
      refresh.setAttribute('aria-busy', 'true');
      try {
        const result = await api.get(ref, 'client');
        const delivery = result.delivery ?? result;
        showTracking(delivery);
        $('client-track-content').hidden = false;
        $('client-track-loading').hidden = true;
        A.say('client-track-status', '');
        try { await showAccess(delivery); } catch (error) { KiyaDS.toast(A.errorMessage(error), { type: 'error' }); }
      } catch (error) {
        $('client-track-loading').hidden = true;
        A.say('client-track-status', A.errorMessage(error), true);
      } finally {
        refresh.removeAttribute('aria-busy');
      }
    }

    refresh.addEventListener('click', async () => { await load(); KiyaDS.toast('Suivi actualisé'); });
    pay.addEventListener('click', async () => {
      pay.setAttribute('aria-busy', 'true');
      try {
        await api.act(ref, 'pay', {}, 'client');
        await load();
        KiyaDS.toast('Paiement Mobile Money validé (simulation)', { type: 'success' });
      } catch (error) {
        KiyaDS.toast(A.errorMessage(error), { type: 'error' });
      } finally { pay.removeAttribute('aria-busy'); }
    });
    main.querySelectorAll('[data-client-contact]').forEach((b) => b.addEventListener('click', () => {
      KiyaDS.toast('Contact simulé. Aucun appel n’est lancé.');
    }));
    $('client-copy').addEventListener('click', () => A.copy($('client-guest-link'), 'Lien destinataire copié'));
    $('client-pickup-copy').addEventListener('click', () => A.copy($('client-pickup-token'), 'Jeton d’enlèvement copié. Collez-le dans KIYA Pro.'));
    load();
  }

  const start = () => {
    if (main.dataset.clientView === 'create') initCreate();
    else if (main.dataset.clientView === 'list') renderList();
    else if (main.dataset.clientView === 'tracking') initTracking();
  };
  if (window.KiyaDS) start(); else document.addEventListener('DOMContentLoaded', start);
})();
