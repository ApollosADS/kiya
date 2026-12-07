/* KIYA Pro — application livreur (missions, navigation, scan QR, code, preuve et incident).
   Reprend la logique de démonstration de kiya-pro.js avec les composants v2. */
(() => {
  'use strict';

  const config = document.body.dataset;
  const page = config.proPage;
  const Kiya = window.Kiya;
  const A = window.KiyaApp;
  const $ = (id) => document.getElementById(id);
  const content = document.querySelector('[data-pro-content]');
  const feedback = document.querySelector('[data-pro-feedback]');
  const netbar = document.querySelector('[data-pro-netbar]');
  const netText = document.querySelector('[data-pro-network-text]');
  const syncButtons = document.querySelectorAll('[data-pro-sync]');
  const offlineSwitch = document.querySelector('[data-pro-offline]');
  const queueControl = document.querySelector('[data-pro-queue]');
  const riskLabels = { standard: 'Standard', intermediate: 'Intermédiaire', high: 'Élevé', financial: 'Financier' };
  const paymentLabels = { pending: 'En attente', collected: 'Encaissement déclaré', verified: 'Encaissement vérifié' };

  let delivery;
  let policy;
  let busy = false;
  let signatureCanvas;
  let hasSignature = false;
  let proofPhoto;
  let proofGps;
  let resolutionChoice = 'received';

  const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = (name, cls = '') => '<i data-k-icon="' + name + '"' + (cls ? ' class="' + cls + '"' : '') + '></i>';
  const para = (text, cls = 'k-body-sm') => '<p class="' + cls + '">' + safe(text) + '</p>';
  const stateLabel = (cycle, value) => Kiya.label(cycle, value) || value || 'Indisponible';
  const money = (v) => Number.isFinite(Number(v)) ? A.money(v) : '—';

  function route(name, ref, options = {}) {
    const params = new URLSearchParams(options);
    if (ref) params.set('ref', ref);
    return config[name] + (params.size ? '?' + params : '');
  }
  const link = (label, path, primary = false, ic = '') =>
    '<a class="k-btn ' + (primary ? 'k-btn--primary k-btn--lg' : '') + ' k-btn--block" href="' + safe(path) + '">' + (ic ? icon(ic) : '') + safe(label) + '</a>';
  const button = (label, action, primary = false, ic = '') =>
    '<button type="button" class="k-btn ' + (primary ? 'k-btn--primary k-btn--lg' : '') + ' k-btn--block" data-action="' + safe(action) + '">' + (ic ? icon(ic) : '') + safe(label) + '</button>';

  function statusDl(item) {
    const fields = [['parcel', 'Colis'], ['validation', 'Validation'], ['courier', 'Livreur'], ['finance', 'Règlement']];
    return '<dl class="k-dl">' + fields.map(([c, l]) => '<div><dt>' + l + '</dt><dd>' + safe(stateLabel(c, item.status?.[c])) + '</dd></div>').join('') + '</dl>';
  }

  function paint(root) { KiyaDS.renderIcons(root || document); }

  function announce(message, kind = '') {
    if (!feedback) { if (message) KiyaDS.toast(message, { type: kind === 'error' ? 'error' : kind === 'queued' ? 'offline' : 'success' }); return; }
    feedback.hidden = !message;
    feedback.className = 'k-alert ' + (kind === 'error' ? 'k-alert--error' : kind === 'queued' ? 'k-alert--warning' : 'k-alert--success');
    feedback.innerHTML = message ? icon(kind === 'error' ? 'circle-alert' : kind === 'queued' ? 'wifi-off' : 'circle-check') + '<div>' + safe(message) + '</div>' : '';
    paint(feedback);
  }
  const focusFeedback = () => feedback && !feedback.hidden && feedback.focus({ preventScroll: false });

  const canAttempt = (i) => i.status?.parcel === 'in_transit' && i.status?.courier === 'on_mission';
  const canConfirm = (i) => canAttempt(i) || (i.status?.parcel === 'handed_over' && ['pending', 'review'].includes(i.status?.validation));
  const canFail = (i) => i.status?.courier === 'on_mission' && ['waiting', 'collected', 'in_transit'].includes(i.status?.parcel);
  const requiresVerified = (i) => i.risk === 'high' || i.risk === 'financial' || i.payment === 'cash';

  /* ---------- Connexion simulée ---------- */
  async function refreshNetwork() {
    let queued = 0;
    try { queued = await Kiya.queueSize(); } catch { queued = 0; }
    const online = Kiya.isOnline();
    if (netText) netText.textContent = (online ? 'En ligne' : 'Hors connexion') + (queued ? ' · ' + queued + ' en attente' : '');
    if (offlineSwitch) offlineSwitch.checked = !online;
    syncButtons.forEach((b) => { b.hidden = !online || !queued; });
    if (netbar) {
      netbar.hidden = online && !queued;
      netbar.className = 'k-netbar' + (online ? ' k-netbar--sync' : '');
      netbar.querySelector('[data-pro-netbar-icon]')?.replaceChildren(KiyaDS.icon(online ? 'refresh-cw' : 'wifi-off'));
      netbar.querySelector('[data-pro-netbar-text]').textContent = online
        ? queued + ' opération(s) à synchroniser'
        : 'Hors connexion · les scans sont gardés sur l’appareil' + (queued ? ' (' + queued + ')' : '');
    }
    if (queueControl) {
      const count = queueControl.querySelector('[data-pro-queue-count]');
      count.textContent = queued > 9 ? '9+' : String(queued);
      count.hidden = !queued;
      const badge = queueControl.querySelector('[data-pro-online]');
      badge.className = 'k-badge ' + (online ? 'k-badge--done' : 'k-badge--offline');
      badge.innerHTML = online ? '<span class="k-badge__dot"></span>En ligne' : icon('wifi-off') + 'Hors ligne';
      paint(badge);
    }
  }

  function setNav(ref) {
    document.querySelectorAll('[data-pro-route]').forEach((a) => {
      const name = a.dataset.proRoute;
      const options = a.dataset.proType ? { type: a.dataset.proType } : {};
      a.href = route(name, name === 'home' ? null : ref, options);
    });
  }

  /* ---------- Accueil livreur ---------- */
  function jobRoute(item) {
    return '<div class="k-order__route"><i class="is-pick"></i><span><b>Collecte</b> · ' + safe(item.pickup || 'À préciser') + '</span>'
      + '<i class="is-drop"></i><span><b>Destination</b> · ' + safe(item.recipient?.address || 'À préciser') + '</span></div>';
  }

  function assignedCard(item) {
    return '<article class="k-card k-mission k-order">'
      + '<div class="k-order__head"><div style="min-width:0"><div class="k-h3 k-num">Mission ' + safe(item.reference) + '</div>'
      + '<div class="k-caption">' + safe(item.item || 'Colis') + ' · risque ' + safe((riskLabels[item.risk] || '').toLowerCase()) + '</div></div>'
      + '<span class="k-amount">' + safe(money(item.amount)) + '</span></div>'
      + jobRoute(item)
      + '<p class="k-caption">' + icon('lock', 'k-icon--sm') + ' Les coordonnées complètes du destinataire s’affichent pendant la mission.</p>'
      + '<div class="k-btn-group"><a class="k-btn" href="' + safe(route('mission', item.reference)) + '">Détails</a>'
      + '<button class="k-btn k-btn--primary" type="button" data-action="start-job" data-reference="' + safe(item.reference) + '">' + icon('navigation') + 'Démarrer</button></div>'
      + '</article>';
  }

  function activeCard(item) {
    const st = A.parcelState(item);
    return '<a class="k-card k-card--interactive k-order" href="' + safe(route('mission', item.reference)) + '">'
      + '<div class="k-order__head"><div style="min-width:0"><div class="k-title k-num">Mission ' + safe(item.reference) + '</div>'
      + '<div class="k-caption k-truncate">' + safe(item.recipient?.address || item.item || '') + '</div></div>'
      + '<span data-badge></span></div>'
      + '<div class="k-order__foot"><span class="k-caption">Risque ' + safe((riskLabels[item.risk] || '').toLowerCase()) + '</span>'
      + '<span class="k-row" style="--k-gap:4px;color:var(--k-orange-40);font:600 14px/20px var(--k-font-body)">Ouvrir' + icon('chevron-right', 'k-icon--sm') + '</span></div>'
      + '</a>';
  }

  async function dashboard() {
    const [jobs, courier] = await Promise.all([Kiya.list('pro'), Kiya.courierState()]);
    const active = jobs.filter((i) => i.status?.courier === 'on_mission');
    const assigned = jobs.filter((i) => i.status?.courier === 'assigned');
    const remaining = jobs.filter((i) => !active.includes(i) && !assigned.includes(i));
    const returns = remaining.filter((i) => i.status?.parcel === 'not_delivered' && i.returnNeeded);
    const other = remaining.filter((i) => !returns.includes(i));
    const availability = active.length ? 'on_mission' : assigned.length ? 'assigned' : courier.state === 'unavailable' ? 'unavailable' : 'available';
    const ready = availability !== 'unavailable';
    const toggle = $('availability-toggle');
    toggle.setAttribute('aria-checked', String(ready));
    toggle.dataset.next = ready ? 'unavailable' : 'available';
    toggle.disabled = Boolean(active.length || assigned.length || !Kiya.isOnline());
    $('status-title').textContent = ready ? (availability === 'on_mission' ? 'En mission' : availability === 'assigned' ? 'Mission assignée' : 'Disponible') : 'En pause';
    $('status-desc').textContent = active.length ? 'GPS partagé pendant la mission active uniquement.'
      : assigned.length ? 'Démarrez la mission pour activer le suivi GPS.'
        : ready ? 'Affectations par la supervision KIYA. GPS en veille.' : 'Aucune nouvelle mission pendant cette pause.';
    $('status-card').classList.toggle('k-card--accent', ready && Boolean(active.length || assigned.length));

    const groups = { assigned: [assigned, assignedCard], active: [active, activeCard], return: [returns, activeCard], other: [other, activeCard] };
    for (const [name, [list, render]] of Object.entries(groups)) {
      const section = document.querySelector('[data-jobs-' + name + ']');
      section.hidden = !list.length;
      const holder = section.querySelector('[data-job-list]');
      holder.innerHTML = list.map(render).join('');
      holder.querySelectorAll('[data-badge]').forEach((slot, i) => slot.replaceWith(A.badge(A.parcelState(list[i]), true)));
      paint(holder);
    }
    $('jobs-other-count').textContent = String(other.length);
    document.querySelector('[data-jobs-empty]').hidden = Boolean(active.length || assigned.length || returns.length);
    setNav(active[0]?.reference || assigned[0]?.reference || returns[0]?.reference || Kiya.reference());
  }

  /* ---------- Mission ---------- */
  function cashCard(item) {
    if (item.payment !== 'cash') return '';
    const state = item.paymentState || 'pending';
    return '<details class="k-collapsible" open><summary><span class="k-item__icon k-item__icon--accent">' + icon('banknote') + '</span><span>Encaissement à la remise<small>'
      + safe(money(item.amount) + ' · ' + (paymentLabels[state] || state)) + '</small></span></summary><div class="k-collapsible__body">'
      + (state !== 'pending' ? para('Encaissement déclaré. Vérification par KIYA Control.') : '<form class="k-stack" style="--k-gap:12px" data-pro-form="cash"><div class="k-field"><label for="cash-amount">Montant effectivement encaissé (FCFA)</label>'
        + '<input id="cash-amount" class="k-input" name="amount" type="number" inputmode="numeric" min="1" step="1" required></div>'
        + '<button class="k-btn k-btn--block" type="submit">Déclarer l’encaissement</button></form>')
      + '</div></details>';
  }

  function mission(item) {
    const parcel = item.status?.parcel;
    const r = item.recipient || {};
    const isPickup = parcel === 'waiting';
    const isReturn = parcel === 'not_delivered' && item.returnNeeded;
    $('mission-ref').textContent = 'Mission ' + item.reference;
    $('mission-status').replaceChildren(A.badge(A.parcelState(item), true));
    $('mission-stop-label').textContent = isReturn ? 'Retour au point de collecte' : isPickup ? 'Prochain arrêt · Collecte' : 'Prochain arrêt · Destinataire';
    $('mission-recipient').textContent = isPickup ? item.item || 'Colis à collecter' : isReturn ? 'Retour du colis' : r.name || 'Destinataire';
    $('mission-address').textContent = (isPickup || isReturn ? item.pickup : r.address) || 'Adresse à préciser';
    $('mission-stop-icon').replaceChildren(KiyaDS.icon(isPickup || isReturn ? 'package' : 'home'));
    $('mission-directions').textContent = r.directions || 'Aucune consigne indiquée.';
    $('legacy-contact-details').textContent = [r.phone, r.backupPhone].filter(Boolean).join(' · ') || 'Aucun numéro indiqué.';

    // Carte : vers la collecte puis vers la destination
    const map = $('mission-map');
    const toPickup = isPickup || item.status?.courier === 'assigned';
    map.setAttribute('data-k-route', toPickup ? '50,86 48,62 30,58 22,40' : '22,40 26,62 46,58 62,40 78,26');
    map.setAttribute('data-k-progress', toPickup ? (item.status?.courier === 'on_mission' ? '0.35' : '0') : parcel === 'in_transit' ? '0.45' : parcel === 'collected' ? '0.05' : '1');
    map.querySelector(':scope > .k-map__svg')?.remove();
    KiyaDS.drawMap(map);
    $('mission-pin-pick').style.cssText = toPickup ? '--x:22%;--y:40%' : '--x:22%;--y:40%';
    $('mission-pin-drop').hidden = toPickup;
    $('mission-courier').hidden = item.status?.courier !== 'on_mission';
    $('mission-gps').hidden = item.status?.courier !== 'on_mission';
    $('mission-eta').textContent = toPickup ? '1,2 km · 5 min' : parcel === 'in_transit' ? '1,8 km · 6 min' : '—';

    let primary = '';
    const secondary = [];
    if (item.status?.courier === 'assigned') primary = button('Démarrer la mission', 'start', true, 'navigation');
    else if (item.status?.courier === 'on_mission' && parcel === 'waiting') primary = link('Scanner le QR de retrait', route('scan', item.reference, { type: 'pickup' }), true, 'scan-line');
    else if (item.status?.courier === 'on_mission' && parcel === 'collected') primary = button('Partir vers le destinataire', 'transit', true, 'navigation');
    else if (canConfirm(item)) {
      primary = link('Scanner le QR du destinataire', route('scan', item.reference, { type: 'receipt-qr' }), true, 'scan-line');
      secondary.push(link('QR illisible ? Saisir le code', route('code', item.reference), false, 'key-round'));
    } else if (isReturn) primary = button('Confirmer le retour', 'return', true, 'history');
    if (canFail(item)) secondary.push(link('Preuve ou incident', route('resolution', item.reference), false, 'triangle-alert'));
    if (!primary) primary = link('Retour aux missions', route('home'), true, 'clipboard-list');
    const actions = document.querySelector('[data-legacy-actions]');
    actions.innerHTML = primary + secondary.join('');
    document.querySelector('[data-legacy-statuses]').innerHTML = statusDl(item);
    const cash = document.querySelector('[data-legacy-cash]');
    cash.innerHTML = ['in_transit', 'handed_over'].includes(parcel) ? cashCard(item) : '';
    cash.hidden = !cash.innerHTML;
    paint(content);
  }

  /* ---------- Scan QR ---------- */
  const qrPrompts = {
    identify: 'Cadrez le QR d’identification collé sur le colis.',
    pickup: 'Cadrez le QR de retrait présenté au point de collecte.',
    'receipt-qr': 'Cadrez le QR présenté par le destinataire après la remise.'
  };
  const qrActions = { identify: 'Vérifier le colis', pickup: 'Confirmer le retrait', 'receipt-qr': 'Confirmer la remise' };

  function qrType(type) {
    const form = $('legacy-scan');
    form.elements.type.value = type;
    const showReceipt = type === 'receipt-qr';
    const receipt = form.querySelector('[data-qr-received]');
    receipt.hidden = !showReceipt;
    form.elements.received.required = showReceipt;
    form.elements.received.disabled = !showReceipt;
    form.elements.received.checked = false;
    document.querySelectorAll('[data-qr-type]').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.qrType === type)));
    $('scanner-hint').textContent = qrPrompts[type];
    $('simulate-scan-label').textContent = qrActions[type];
    $('scan-gps-note').textContent = type === 'pickup' ? 'Le scan réussi démarre le suivi GPS de la mission.'
      : type === 'receipt-qr' ? 'Le scan réussi confirme l’arrivée et arrête le suivi GPS.' : 'Vérifie que le colis correspond à la mission.';
  }

  function scanner(item) {
    $('scan-ref').textContent = '#' + item.reference;
    const requested = new URLSearchParams(location.search).get('type');
    const type = Object.hasOwn(qrPrompts, requested) ? requested : canConfirm(item) ? 'receipt-qr' : 'pickup';
    const form = $('legacy-scan');
    form.reset();
    qrType(type);
    form.elements.value.disabled = false;
    $('simulate-scan-btn').disabled = false;
    const done = item.status?.parcel === 'handed_over' || (type === 'pickup' && item.status?.parcel !== 'waiting');
    document.querySelector('.k-scanner').classList.toggle('k-scanner--ok', done && Boolean(item.status));
    form.hidden = done;
    $('scan-next').hidden = !done;
  }

  /* ---------- Code de secours ---------- */
  function codePage(item) {
    $('code-ref').textContent = '#' + item.reference;
    const possible = canConfirm(item);
    const form = document.querySelector('[data-legacy-code-form]');
    form.reset();
    form.querySelectorAll('.k-otp input').forEach((i) => { i.value = ''; });
    form.hidden = !possible;
    document.querySelector('[data-code-instructions]').hidden = !possible;
    const handedOver = item.status?.parcel === 'handed_over';
    document.querySelector('[data-legacy-code-hint]').hidden = possible || handedOver;
    $('delivery-done-card').hidden = !handedOver;
    document.querySelector('[data-code-alternatives]').hidden = handedOver;
    if (handedOver) {
      const ok = item.status?.validation === 'confirmed';
      $('done-title').textContent = ok ? 'Livraison terminée' : 'Remise déclarée';
      $('done-body').textContent = 'Remise ' + (ok ? 'confirmée' : 'enregistrée') + ' pour #' + item.reference + '. Le suivi GPS de cette mission est terminé.';
      $('done-footer').textContent = 'Validation : ' + stateLabel('validation', item.status?.validation) + ' · Règlement : ' + stateLabel('finance', item.status?.finance);
      const t = A.time(item.handedOverAt);
      $('done-time').hidden = !t;
      $('done-time').textContent = t;
    }
  }

  /* ---------- Preuve et incident ---------- */
  function alternativeCard(item) {
    if (requiresVerified(item) && !item.authorized) {
      return '<section class="k-card k-stack" style="--k-gap:12px"><div class="k-row">' + icon('shield-check') + '<h2 class="k-h3">Validation renforcée</h2></div>'
        + para('Avant la remise, validez le QR ou le code, ou demandez l’autorisation de la supervision.')
        + link('Scanner le QR de réception', route('scan', item.reference, { type: 'receipt-qr' }), true, 'scan-line')
        + link('Utiliser un code', route('code', item.reference), false, 'key-round') + '</section>';
    }
    const guide = item.risk === 'intermediate' && !item.authorized
      ? 'Preuve renforcée : ajoutez une signature et, en complément, une photo autorisée ou le GPS.'
      : 'La preuve sera vérifiée par KIYA.';
    return '<section class="k-card k-stack" style="--k-gap:14px"><h2 class="k-h3">Ajouter une preuve de remise</h2>' + para(guide)
      + '<form class="k-stack" style="--k-gap:14px" data-pro-form="alternative">'
      + '<label class="k-check"><input type="checkbox" name="received" required><span>J’ai remis le colis.</span></label>'
      + '<div class="k-field"><label for="proof-method">Mode de preuve</label><select id="proof-method" class="k-input" name="method"><option value="signature">Signature du destinataire</option>'
      + '<option value="photo">Photo du colis remis</option><option value="independent">Confirmation indépendante</option>'
      + (item.authorized ? '<option value="exception">Remise autorisée par la supervision</option>' : '<option value="exception">Exception à vérifier</option>')
      + '</select></div>'
      + '<fieldset class="k-field" style="border:0;padding:0;margin:0" data-signature-group><legend class="k-field__label" style="margin-bottom:6px">Signature du destinataire</legend>'
      + '<canvas class="k-signature" width="620" height="220" aria-label="Zone de signature" data-signature></canvas>'
      + '<div class="k-row k-row--between"><span class="k-help" data-signature-info>Tracez une signature de démonstration.</span><button type="button" class="k-link" data-action="clear-signature">Effacer</button></div></fieldset>'
      + '<details class="k-collapsible" data-proof-photo><summary><span class="k-item__icon">' + icon('camera') + '</span><span>Photo ou repère GPS</span></summary><div class="k-collapsible__body">'
      + '<label class="k-check"><input type="checkbox" name="photoConsent"><span>Simuler l’accord du destinataire pour la photo.</span></label>'
      + '<button type="button" class="k-btn k-btn--block" data-action="photo" disabled>' + icon('image') + 'Ajouter la photo d’exemple</button>'
      + '<figure class="k-photo" data-photo-preview hidden><div aria-hidden="true">' + icon('package-check', 'k-icon--xl') + '</div><figcaption>Colis illustratif</figcaption></figure>'
      + '<p class="k-help" data-photo-info role="status" hidden></p>'
      + '<button type="button" class="k-btn k-btn--block" data-action="gps">' + icon('locate') + 'Ajouter des coordonnées fictives</button>'
      + '<p class="k-help" data-gps-info role="status" hidden></p></div></details>'
      + '<details class="k-collapsible" data-proof-extras><summary><span class="k-item__icon">' + icon('users') + '</span><span>Note ou remise à un tiers</span></summary><div class="k-collapsible__body">'
      + '<div class="k-field" data-proof-note><label for="proof-note">Note de remise</label><textarea id="proof-note" class="k-input" name="note" maxlength="500" rows="2"></textarea></div>'
      + '<div class="k-field"><label for="proof-third">Nom du tiers autorisé</label><input id="proof-third" class="k-input" name="thirdParty" autocomplete="off" maxlength="100"></div>'
      + '<label class="k-check"><input type="checkbox" name="thirdPartyAuthorized"><span>J’ai vérifié l’autorisation de ce tiers.</span></label>'
      + '</div></details>'
      + '<button type="submit" class="k-btn k-btn--primary k-btn--lg k-btn--block">' + icon('check') + 'Enregistrer la preuve</button></form></section>';
  }

  function incidentCard(item) {
    return '<section class="k-card k-stack" style="--k-gap:14px" id="tentative"><h2 class="k-h3">Colis non remis</h2>'
      + para(item.status.parcel === 'waiting' ? 'Enregistrez la tentative si l’enlèvement n’a pas eu lieu.'
        : 'Si la remise n’a pas eu lieu, enregistrez la tentative et suivez les consignes de retour.')
      + '<form class="k-stack" style="--k-gap:14px" data-pro-form="failed">'
      + '<div class="k-field"><label for="fail-reason">Situation</label><select id="fail-reason" class="k-input" name="reason" required>'
      + '<option value="">Choisir une situation</option><option value="absent">Destinataire absent</option>'
      + '<option value="refused">Refus du colis</option><option value="high_risk">Validation renforcée indisponible</option>'
      + '<option value="other">Autre motif</option></select></div>'
      + '<div class="k-field"><label for="fail-note">Note de tentative</label><textarea id="fail-note" class="k-input" name="note" rows="2" maxlength="500" required></textarea></div>'
      + '<button type="submit" class="k-btn k-btn--danger-solid k-btn--lg k-btn--block">Enregistrer la non-remise</button></form></section>';
  }

  function resolution(item) {
    const parcel = item.status?.parcel;
    const eligible = canAttempt(item);
    const failed = canFail(item);
    const choices = eligible && failed ? '<div class="k-segmented k-segmented--block" role="group" aria-label="Issue de la remise">'
      + '<button type="button" data-resolution-choice="received" aria-pressed="' + (resolutionChoice === 'received') + '">' + icon('package-check', 'k-icon--sm') + 'Colis remis</button>'
      + '<button type="button" data-resolution-choice="failed" aria-pressed="' + (resolutionChoice === 'failed') + '">' + icon('circle-x', 'k-icon--sm') + 'Non remis</button></div>' : '';
    const received = eligible ? '<div data-resolution-panel="received"' + (failed && resolutionChoice !== 'received' ? ' hidden' : '') + '>' + alternativeCard(item) + '</div>' : '';
    const notReceived = failed ? '<div data-resolution-panel="failed"' + (eligible && resolutionChoice !== 'failed' ? ' hidden' : '') + '>' + incidentCard(item) + '</div>' : '';
    const guidance = eligible && policy ? para('Délais de simulation : tentative ' + policy.normalSeconds + ' s, preuve alternative '
      + policy.alternativeSeconds + ' s, disponibilité du livreur ' + policy.releaseSeconds + ' s après une remise effective et autorisée.', 'k-caption') : '';
    const done = parcel === 'handed_over';
    const statusText = done ? 'Validation : ' + stateLabel('validation', item.status?.validation) + '. Le suivi GPS de cette mission est terminé.'
      : ['waiting', 'collected'].includes(parcel) ? 'La preuve de remise est disponible pendant le trajet vers le destinataire.' : stateLabel('parcel', parcel);
    const status = !eligible && !failed ? '<section class="k-card"><div class="k-empty" style="padding:16px 8px">'
      + '<span class="k-empty__art"' + (done ? ' style="background:var(--k-success-bg);color:var(--k-success-fg)"' : '') + '>' + icon(done ? 'package-check' : 'route') + '</span>'
      + (done ? '<span class="k-empty__title">Remise enregistrée</span>' : '')
      + '<span class="k-empty__text">' + safe(statusText) + '</span>'
      + (parcel === 'not_delivered' && item.returnNeeded ? button('Confirmer le retour', 'return', true) : link(done ? 'Retour aux missions' : 'Retour à la mission', done ? route('home') : route('mission', item.reference), true)) + '</div></section>' : '';
    const ref = $('resolution-ref');
    if (ref) ref.textContent = 'Mission ' + item.reference;
    return choices + received + notReceived + status
      + '<details class="k-collapsible"><summary><span class="k-item__icon">' + icon('file-text') + '</span><span>Détails de la livraison</span></summary><div class="k-collapsible__body">'
      + statusDl(item) + guidance + '</div></details>';
  }

  function initSignature() {
    signatureCanvas = content.querySelector('[data-signature]');
    if (!signatureCanvas) return;
    const canvas = signatureCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    Object.assign(ctx, { lineWidth: 4, strokeStyle: '#111111', lineCap: 'round', lineJoin: 'round' });
    let pointer;
    const xy = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height]; };
    canvas.addEventListener('pointerdown', (e) => { if (pointer != null) return; pointer = e.pointerId; canvas.setPointerCapture(pointer); ctx.beginPath(); ctx.moveTo(...xy(e)); });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pointer) return;
      ctx.lineTo(...xy(e)); ctx.stroke();
      if (!hasSignature) { hasSignature = true; content.querySelector('[data-signature-info]').textContent = 'Signature capturée.'; }
    });
    const release = (e) => { if (e.pointerId === pointer) pointer = null; };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => canvas.addEventListener(t, release));
  }

  function updateProofFields(form) {
    const method = form.elements.method.value;
    const stronger = delivery.risk === 'intermediate' && !delivery.authorized;
    form.querySelector('[data-signature-group]').hidden = method !== 'signature' && !stronger;
    const requiredNote = method === 'independent' || method === 'exception';
    form.elements.note.required = requiredNote;
    const note = form.querySelector('[data-proof-note]');
    const extras = form.querySelector('[data-proof-extras]');
    if (requiredNote) extras.before(note);
    else extras.querySelector('.k-collapsible__body').prepend(note);
    if (method === 'photo' || stronger) form.querySelector('[data-proof-photo]').open = true;
  }

  /* ---------- Rendu et actions ---------- */
  function drawPage(item) {
    delivery = item;
    setNav(item.reference);
    hasSignature = false;
    proofPhoto = undefined;
    proofGps = undefined;
    if (page === 'mission') mission(item);
    else if (page === 'scan') scanner(item);
    else if (page === 'code') codePage(item);
    else if (page === 'resolution') {
      content.innerHTML = resolution(item);
      paint(content);
      initSignature();
      const proofForm = content.querySelector('[data-pro-form="alternative"]');
      if (proofForm) updateProofFields(proofForm);
    }
  }

  async function load() {
    await refreshNetwork();
    if (page === 'home') await dashboard();
    else {
      const item = await Kiya.get(Kiya.reference(), 'pro');
      if (!item) throw new Error('Mission indisponible sur cet appareil.');
      if (page === 'resolution') policy = await Kiya.settings();
      drawPage(item);
    }
  }

  const actionMessages = {
    start: 'Mission démarrée. Suivi GPS activé.', identify: 'Référence du colis reconnue.',
    pickup: 'Colis récupéré. Suivi GPS activé.', transit: 'Trajet vers le destinataire démarré.',
    'receipt-qr': 'Livraison terminée. Suivi GPS arrêté.', 'receipt-code': 'Livraison terminée par code. Suivi GPS arrêté.',
    alternative: 'Remise déclarée. La validation reste à vérifier.', failed: 'Tentative de livraison enregistrée.',
    return: 'Retour physique enregistré.', cash: 'Encaissement déclaré. La vérification est en attente.'
  };

  async function act(action, input) {
    if (busy || !delivery) return;
    busy = true;
    content.setAttribute('aria-busy', 'true');
    try {
      const item = await Kiya.act(delivery.reference, action, input, 'pro');
      drawPage(item);
      if (item.queued) announce('Opération enregistrée sur cet appareil. Confirmation en attente de synchronisation.', 'queued');
      else if (action === 'failed' && item.returnNeeded) announce('Tentative enregistrée. Le colis reste à retourner.');
      else announce(actionMessages[action]);
      if (['pickup', 'receipt-qr', 'receipt-code'].includes(action) && page === 'scan') {
        document.querySelector('.k-scanner')?.classList.add('k-scanner--ok');
      }
      focusFeedback();
    } catch (error) {
      if (action === 'receipt-code') document.querySelector('[data-pro-otp]')?.classList.add('k-otp--error');
      announce(error?.message || 'Cette opération n’a pas pu être enregistrée.', 'error');
      focusFeedback();
    } finally {
      busy = false;
      content.removeAttribute('aria-busy');
      void refreshNetwork();
    }
  }

  const root = document.querySelector('.k-app') || document;
  root.addEventListener('change', (e) => {
    const f = e.target;
    if (f.name === 'photoConsent') {
      content.querySelector('[data-action="photo"]').disabled = !f.checked;
      if (!f.checked) { proofPhoto = undefined; content.querySelector('[data-photo-preview]').hidden = true; content.querySelector('[data-photo-info]').hidden = true; }
    }
    if (f.name === 'method' && f.form?.dataset.proForm === 'alternative') updateProofFields(f.form);
  });

  root.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form.matches('[data-pro-form]')) return;
    e.preventDefault();
    const { elements } = form;
    const action = form.dataset.proForm;
    const otp = form.querySelector('[data-pro-otp]');
    if (otp) elements.code.value = [...otp.querySelectorAll('input')].map((i) => i.value).join('');
    if (otp && !/^\d{6}$/.test(elements.code.value)) {
      otp.classList.add('k-otp--error');
      announce('Saisissez les 6 chiffres du code.', 'error');
      otp.querySelector('input')?.focus();
      return;
    }
    if (!form.reportValidity()) return;
    if (action === 'qr') void act(elements.type.value, { value: elements.value.value.trim(), received: elements.received.checked });
    else if (action === 'receipt-code') void act(action, { code: elements.code.value.trim(), received: elements.received.checked });
    else if (action === 'alternative') {
      const proof = {
        received: elements.received.checked, method: elements.method.value, note: elements.note.value.trim(),
        signature: hasSignature ? signatureCanvas.toDataURL('image/png') : undefined,
        photo: elements.photoConsent.checked ? proofPhoto : undefined, photoConsent: elements.photoConsent.checked,
        gps: proofGps, thirdParty: elements.thirdParty.value.trim(), thirdPartyAuthorized: elements.thirdPartyAuthorized.checked
      };
      if (proof.method === 'signature' && !proof.signature) { announce('Demandez au destinataire de signer ou choisissez une autre preuve.', 'error'); focusFeedback(); }
      else if (proof.method === 'photo' && !proof.photo) { announce('Ajoutez une photo avec l’accord du destinataire.', 'error'); focusFeedback(); }
      else if (proof.thirdParty && !proof.thirdPartyAuthorized) { announce('Vérifiez l’autorisation du tiers avant de déclarer la remise.', 'error'); focusFeedback(); }
      else void act(action, proof);
    } else if (action === 'failed') void act(action, { reason: elements.reason.value, note: elements.note.value.trim() });
    else if (action === 'cash') void act(action, { amount: Number(elements.amount.value) });
  });

  root.addEventListener('click', async (e) => {
    const choice = e.target.closest('[data-resolution-choice]');
    if (choice) {
      resolutionChoice = choice.dataset.resolutionChoice;
      content.querySelectorAll('[data-resolution-choice]').forEach((o) => o.setAttribute('aria-pressed', String(o === choice)));
      content.querySelectorAll('[data-resolution-panel]').forEach((p) => { p.hidden = p.dataset.resolutionPanel !== resolutionChoice; });
      return;
    }
    const contact = e.target.closest('[data-contact-toggle]');
    if (contact) {
      const details = $(contact.getAttribute('aria-controls'));
      details.hidden = !details.hidden;
      contact.setAttribute('aria-expanded', String(!details.hidden));
      contact.lastChild.textContent = details.hidden ? 'Afficher le contact' : 'Masquer le contact';
      return;
    }
    const tab = e.target.closest('[data-qr-type]');
    if (tab) { qrType(tab.dataset.qrType); return; }
    const control = e.target.closest('[data-action]');
    if (!control) return;
    const action = control.dataset.action;
    if (action === 'clear-signature') {
      signatureCanvas?.getContext('2d')?.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
      hasSignature = false;
      content.querySelector('[data-signature-info]').textContent = 'Signature effacée.';
    } else if (action === 'gps') {
      proofGps = { latitude: 6.356, longitude: 2.404 };
      const info = content.querySelector('[data-gps-info]');
      info.textContent = 'Coordonnées fictives ajoutées à la preuve.';
      info.hidden = false;
    } else if (action === 'photo') {
      if (!content.querySelector('[name="photoConsent"]').checked) return;
      proofPhoto = 'photo-colis-demo';
      content.querySelector('[data-photo-preview]').hidden = false;
      const info = content.querySelector('[data-photo-info]');
      info.textContent = 'Photo d’exemple ajoutée à la preuve.';
      info.hidden = false;
    } else if (action === 'availability') {
      if (busy) return;
      busy = true;
      try {
        await Kiya.setCourier(control.dataset.next);
        await dashboard();
        KiyaDS.toast(control.dataset.next === 'available' ? 'Vous êtes disponible' : 'Pause activée');
      } catch (error) {
        announce(error?.message || 'La disponibilité ne peut pas être modifiée.', 'error');
      } finally { busy = false; }
    } else if (action === 'start-job') {
      if (busy) return;
      busy = true;
      control.setAttribute('aria-busy', 'true');
      try {
        const item = await Kiya.act(control.dataset.reference, 'start', {}, 'pro');
        location.href = route('mission', item.reference);
      } catch (error) {
        announce(error?.message || 'Impossible de démarrer cette mission.', 'error');
        focusFeedback();
      } finally { busy = false; control.removeAttribute('aria-busy'); }
    } else void act(action, {});
  });


  syncButtons.forEach((b) => b.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    b.setAttribute('aria-busy', 'true');
    try {
      const s = await Kiya.sync();
      announce('Synchronisation : ' + s.sent + ' transmise(s) · ' + s.pending + ' en attente · ' + s.failed + ' à revoir.', s.pending || s.failed ? 'queued' : '');
      busy = false;
      await load();
    } catch (error) {
      announce(error?.message || 'La mise à jour de la file simulée a échoué.', 'error');
    } finally { busy = false; b.removeAttribute('aria-busy'); }
  }));

  offlineSwitch?.addEventListener('change', async () => {
    if (busy) { offlineSwitch.checked = !Kiya.isOnline(); return; }
    busy = true;
    offlineSwitch.disabled = true;
    try {
      await Kiya.setOffline(offlineSwitch.checked);
      await refreshNetwork();
      if (page === 'home') await dashboard();
      KiyaDS.toast(Kiya.isOnline() ? 'Connexion simulée rétablie' : 'Mode hors connexion simulé', { type: Kiya.isOnline() ? 'success' : 'offline' });
    } catch (error) {
      announce(error?.message || 'Impossible de changer le mode de simulation.', 'error');
      await refreshNetwork();
    } finally { busy = false; offlineSwitch.disabled = false; }
  });
  window.addEventListener('kiya:sync', refreshNetwork);

  if (!Kiya) {
    if (offlineSwitch) offlineSwitch.disabled = true;
    announce('La démonstration n’a pas pu être chargée.', 'error');
    return;
  }
  load().catch((error) => {
    announce(error?.message || 'Impossible de lire cette mission.', 'error');
    if (page === 'resolution') content.insertAdjacentHTML('beforeend', link('Retour aux missions', route('home'), true));
  });
})();
