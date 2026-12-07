(() => {
  'use strict';

  const config = document.body.dataset;
  const page = config.proPage;
  const legacy = document.body.hasAttribute('data-pro-legacy');
  const content = document.querySelector('[data-pro-content]');
  const feedback = document.querySelector('[data-pro-feedback]');
  const network = document.querySelector('[data-pro-network]');
  const networkText = document.querySelector('[data-pro-network-text]');
  const syncButton = document.querySelector('[data-pro-sync]');
  const offlineSwitch = document.querySelector('[data-pro-offline]');
  const queueControl = document.querySelector('[data-pro-queue]');
  const Kiya = window.Kiya;
  const riskLabels = { standard: 'Standard', intermediate: 'Intermédiaire', high: 'Élevé', financial: 'Financier' };
  const paymentLabels = { pending: 'En attente', collected: 'Encaissement déclaré', verified: 'Encaissement vérifié' };
  const currency = new Intl.NumberFormat('fr-FR');
  const para = (text, classes = 'pro-muted') => '<p class="' + classes + '">' + safe(text) + '</p>';

  let delivery;
  let policy;
  let busy = false;
  let signatureCanvas;
  let hasSignature = false;
  let proofPhoto;
  let proofGps;
  let resolutionChoice = 'received';

  function safe(value) {
    const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value ?? '').replace(/[&<>"']/g, (char) => escapes[char]);
  }

  function route(name, ref, options = {}) {
    const params = new URLSearchParams(options);
    if (ref) params.set('ref', ref);
    return config[name] + (params.size ? '?' + params : '');
  }

  function link(label, path, primary = false) {
    return '<a class="' + (primary ? 'pro-link pro-link--solid' : 'pro-text-link') + '" href="' + safe(path) + '">' + safe(label) + '</a>';
  }

  function button(label, action, primary = false) {
    return '<button type="button" class="pro-button' + (primary ? ' pro-button--solid' : '') + '" data-action="' + safe(action) + '">' + safe(label) + '</button>';
  }

  function stateLabel(cycle, value) {
    return Kiya.label(cycle, value) || value || 'Indisponible';
  }

  function money(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? currency.format(amount) + ' FCFA' : '—';
  }

  function intro(title, detail) {
    return '<div class="pro-intro"><h1>' + safe(title) + '</h1>' + (detail ? para(detail) : '') + '</div>';
  }

  function displayStatuses(item) {
    const fields = [
      ['parcel', 'Colis'], ['validation', 'Validation'],
      ['courier', 'Livreur'], ['finance', 'Règlement'],
    ];
    return '<dl class="pro-stats">' + fields.map(([cycle, label]) =>
      '<div><dt>' + label + '</dt><dd>' + safe(stateLabel(cycle, item.status?.[cycle])) + '</dd></div>'
    ).join('') + '</dl>';
  }

  function announce(message, kind = '') {
    feedback.dataset.kind = kind;
    feedback.hidden = !message;
    feedback.textContent = message || '';
  }

  function canAttempt(item) {
    return item.status?.parcel === 'in_transit' && item.status?.courier === 'on_mission';
  }

  function canConfirm(item) {
    return canAttempt(item) || item.status?.parcel === 'handed_over'
      && ['pending', 'review'].includes(item.status?.validation);
  }

  function canFail(item) {
    return item.status?.courier === 'on_mission' && ['waiting', 'collected', 'in_transit'].includes(item.status?.parcel);
  }

  function requiresVerified(item) {
    return item.risk === 'high' || item.risk === 'financial' || item.payment === 'cash';
  }

  async function refreshNetwork() {
    let queued = 0;
    try {
      queued = await Kiya.queueSize();
    } catch {
      queued = 0;
    }
    const online = Kiya.isOnline();
    network.dataset.online = String(online);
    networkText.textContent = (online ? 'En ligne' : 'Hors connexion') + (queued ? ' · ' + queued + ' en attente' : '');
    offlineSwitch.checked = !online;
    syncButton.hidden = !online || !queued;
    const queueCount = queueControl?.querySelector('[data-pro-queue-count]');
    if (queueCount) {
      queueCount.textContent = queued > 9 ? '9+' : String(queued);
      queueCount.closest('[data-pro-queue-badge]').hidden = !queued;
    }
    if (queued) network.open = true;
  }

  function setNav(ref) {
    document.querySelectorAll('[data-pro-route]').forEach((element) => {
      const name = element.dataset.proRoute;
      const options = element.dataset.proType ? { type: element.dataset.proType } : {};
      element.href = route(name, name === 'home' ? null : ref, options);
    });
  }

  function legacyText(name, value, scope = document) {
    const element = scope.querySelector('[data-' + name + ']');
    if (element) element.textContent = value || '';
  }

  function renderLegacyJob(template, item) {
    const card = template.content.cloneNode(true);
    const title = 'Mission ' + item.reference;
    legacyText('job-title', title, card);
    legacyText('job-item', item.item || 'Colis', card);
    legacyText('job-amount', money(item.amount), card);
    legacyText('job-pickup', item.pickup || 'À préciser', card);
    legacyText('job-destination', item.recipient?.address || 'À préciser', card);
    legacyText('job-detail', stateLabel('parcel', item.status?.parcel), card);
    legacyText('job-risk', riskLabels[item.risk] || '', card);
    card.querySelector('[data-job-link]').href = route('mission', item.reference);
    const start = card.querySelector('[data-job-start]');
    if (start) start.dataset.reference = item.reference;
    return card;
  }

  async function dashboard() {
    const [jobs, courier] = await Promise.all([Kiya.list('pro'), Kiya.courierState()]);
    const active = jobs.filter((item) => item.status?.courier === 'on_mission');
    const assigned = jobs.filter((item) => item.status?.courier === 'assigned');
    const remaining = jobs.filter((item) => !active.includes(item) && !assigned.includes(item));
    const returns = remaining.filter((item) => item.status?.parcel === 'not_delivered' && item.returnNeeded);
    const other = remaining.filter((item) => !returns.includes(item));
    const availability = active.length ? 'on_mission' : assigned.length ? 'assigned' : courier.state === 'unavailable' ? 'unavailable' : 'available';
    const ready = availability !== 'unavailable';
    const toggle = document.getElementById('availability-toggle');
    toggle.setAttribute('aria-checked', String(ready));
    toggle.dataset.next = ready ? 'unavailable' : 'available';
    toggle.disabled = Boolean(active.length || assigned.length || !Kiya.isOnline());
    toggle.classList.toggle('justify-end', ready);
    toggle.classList.toggle('justify-start', !ready);
    toggle.classList.toggle('bg-light-primary', ready);
    toggle.classList.toggle('bg-light-surface', !ready);
    toggle.classList.toggle('border-light-primary', ready);
    toggle.classList.toggle('border-light-outline-variant', !ready);
    document.getElementById('status-dot').classList.toggle('bg-success', ready);
    document.getElementById('status-dot').classList.toggle('bg-light-on-surface-variant', !ready);
    document.getElementById('status-title').textContent = stateLabel('courier', availability);
    document.getElementById('status-desc').textContent = active.length || assigned.length ? '' : ready ? 'Affectations par la supervision KIYA' : 'Aucune nouvelle mission pendant cette pause';
    for (const [group, list] of [['assigned', assigned], ['active', active], ['return', returns], ['other', other]]) {
      const section = document.querySelector('[data-jobs-' + group + ']');
      const template = document.querySelector(group === 'assigned' ? '[data-assigned-template]' : '[data-active-template]');
      section.hidden = !list.length;
      section.querySelector('[data-job-list]').replaceChildren(...list.map((item) => renderLegacyJob(template, item)));
    }
    document.querySelector('[data-jobs-empty]').hidden = Boolean(jobs.length);
    setNav(active[0]?.reference || assigned[0]?.reference || returns[0]?.reference || Kiya.reference());
    window.lucide?.createIcons();
  }

  function cashCard(item) {
    if (item.payment !== 'cash') return '';
    const state = item.paymentState || 'pending';
    return '<details class="pro-disclosure"><summary>Encaissement à la remise</summary><div class="pro-disclosure-body">'
      + para(money(item.amount) + ' · ' + (paymentLabels[state] || state))
      + (state !== 'pending' ? '' : '<form class="pro-form" data-pro-form="cash"><label class="pro-field"><span>Montant effectivement encaissé (FCFA)</span>'
        + '<input name="amount" type="number" inputmode="numeric" min="1" step="1" required></label>'
        + '<button class="pro-button" type="submit">Déclarer l’encaissement</button></form>')
      + '</div></details>';
  }

  function legacyMission(item) {
    const parcel = item.status?.parcel;
    const recipient = item.recipient || {};
    const isPickup = parcel === 'waiting';
    const isReturn = parcel === 'not_delivered' && item.returnNeeded;
    legacyText('legacy-ref', 'Mission ' + item.reference);
    legacyText('legacy-parcel', stateLabel('parcel', parcel));
    legacyText('legacy-stop-label', isReturn ? 'Collecte initiale' : isPickup ? 'Point d’enlèvement' : 'Destinataire');
    legacyText('legacy-recipient', isPickup ? item.item || 'Colis à collecter' : isReturn ? 'Retour du colis' : recipient.name || 'Destinataire');
    legacyText('legacy-address', (isPickup || isReturn ? item.pickup : recipient.address) || 'Adresse à préciser');
    legacyText('legacy-directions', recipient.directions || 'Aucune consigne indiquée.');
    legacyText('legacy-contact', [recipient.phone, recipient.backupPhone].filter(Boolean).join(' · ') || 'Aucun numéro indiqué.');

    let primary = '';
    const secondary = [];
    if (item.status?.courier === 'assigned') {
      primary = button('Démarrer la mission', 'start', true);
    } else if (item.status?.courier === 'on_mission' && parcel === 'waiting') {
      primary = link('Scanner le QR d’enlèvement', route('scan', item.reference, { type: 'pickup' }), true);
    } else if (item.status?.courier === 'on_mission' && parcel === 'collected') {
      primary = button('Partir vers le destinataire', 'transit', true);
    } else if (canConfirm(item)) {
      primary = link('Scanner le QR de réception', route('scan', item.reference, { type: 'receipt-qr' }), true);
      secondary.push(link('Utiliser un code', route('code', item.reference)));
    } else if (isReturn) {
      primary = button('Confirmer le retour', 'return', true);
    }
    if (canFail(item)) secondary.push(link('Preuve ou incident', route('resolution', item.reference)));
    if (!primary) primary = link('Retour aux missions', route('home'), true);
    content.querySelector('[data-legacy-actions]').innerHTML = primary
      + (secondary.length ? '<div class="pro-secondary-actions">' + secondary.join('') + '</div>' : '');
    content.querySelector('[data-legacy-statuses]').innerHTML = displayStatuses(item);
    const cash = content.querySelector('[data-legacy-cash]');
    cash.innerHTML = ['in_transit', 'handed_over'].includes(parcel) ? cashCard(item) : '';
    cash.hidden = !cash.hasChildNodes();
  }

  const qrPrompts = {
    identify: 'Collez le QR d’identification du colis fourni par l’expéditeur.',
    pickup: 'Collez le QR d’enlèvement fourni par l’expéditeur.',
    'receipt-qr': 'Après la remise, collez le QR fourni par le destinataire.',
  };

  const qrActions = { identify: 'Vérifier le colis', pickup: 'Confirmer l’enlèvement', 'receipt-qr': 'Confirmer la remise' };

  function legacyQrType(type) {
    const form = document.getElementById('legacy-scan');
    form.elements.type.value = type;
    const showReceipt = type === 'receipt-qr';
    const receipt = form.querySelector('[data-qr-received]');
    receipt.hidden = !showReceipt;
    form.elements.received.required = showReceipt;
    form.elements.received.disabled = !showReceipt;
    form.elements.received.checked = false;
    content.querySelectorAll('[data-qr-type]').forEach((tab) => {
      tab.setAttribute('aria-pressed', String(tab.dataset.qrType === type));
    });
    document.getElementById('scanner-hint').textContent = qrPrompts[type];
    document.getElementById('simulate-scan-label').textContent = qrActions[type];
  }

  function legacyScanner(item) {
    legacyText('legacy-ref', item.reference);
    const requested = new URLSearchParams(location.search).get('type');
    const type = Object.hasOwn(qrPrompts, requested) ? requested : canConfirm(item) ? 'receipt-qr' : 'pickup';
    const form = document.getElementById('legacy-scan');
    form.reset();
    legacyQrType(type);
    form.elements.value.disabled = false;
    document.getElementById('simulate-scan-btn').disabled = false;
  }

  function legacyCode(item) {
    legacyText('legacy-ref', item.reference);
    const possible = canConfirm(item);
    const form = content.querySelector('[data-legacy-code-form]');
    form.reset();
    form.hidden = !possible;
    content.querySelector('[data-code-instructions]').hidden = !possible;
    const handedOver = item.status?.parcel === 'handed_over';
    content.querySelector('[data-legacy-code-hint]').hidden = possible || handedOver;
    document.getElementById('delivery-done-card').hidden = !handedOver;
    if (handedOver) {
      legacyText('legacy-done-title', item.status?.validation === 'confirmed' ? 'Remise confirmée' : 'Remise déclarée');
      legacyText('legacy-done-body', item.reference + ' · ' + stateLabel('validation', item.status?.validation));
      legacyText('legacy-done-footer', 'Règlement : ' + stateLabel('finance', item.status?.finance));
      const time = document.getElementById('done-time');
      const moment = Date.parse(item.handedOverAt);
      time.hidden = !Number.isFinite(moment);
      if (!time.hidden) time.textContent = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' }).format(moment);
    }
  }

  function alternativeCard(item) {
    if (requiresVerified(item) && !item.authorized) {
      return '<section class="pro-card"><h2>Validation renforcée</h2>'
        + para('Avant la remise, validez le QR ou le code, ou demandez l’autorisation de la supervision.')
        + '<div class="pro-actions">' + link('Scanner le QR de réception', route('scan', item.reference, { type: 'receipt-qr' }), true)
        + link('Utiliser un code', route('code', item.reference)) + '</div></section>';
    }
    const guide = item.risk === 'intermediate' && !item.authorized
      ? 'Preuve renforcée : ajoutez une signature et, en complément, une photo autorisée ou le GPS.'
      : 'La preuve sera vérifiée par KIYA.';
    return '<section class="pro-card"><h2>Ajouter une preuve</h2>' + para(guide)
      + '<form class="pro-form" data-pro-form="alternative">'
      + '<label class="pro-check"><input type="checkbox" name="received" required><span>J’ai remis le colis.</span></label>'
      + '<label class="pro-field"><span>Mode de preuve</span><select name="method"><option value="signature">Signature du destinataire</option>'
      + '<option value="photo">Photo du colis remis</option><option value="independent">Confirmation indépendante</option>'
      + (item.authorized ? '<option value="exception">Remise autorisée par la supervision</option>' : '<option value="exception">Exception à vérifier</option>')
      + '</select></label>'
      + '<fieldset class="pro-fields" data-signature-group><legend class="pro-small">Signature du destinataire</legend>'
      + '<canvas class="pro-signature" width="620" height="200" aria-label="Zone de signature" data-signature></canvas>'
      + '<button type="button" class="pro-text-link" data-action="clear-signature">Effacer la signature</button>'
      + '<p class="pro-muted pro-small" data-signature-info>Tracez une signature de démonstration.</p></fieldset>'
      + '<details class="pro-disclosure" data-proof-photo><summary>Photo ou repère GPS</summary><div class="pro-disclosure-body">'
      + '<label class="pro-check"><input type="checkbox" name="photoConsent"><span>Simuler l’accord du destinataire pour la photo.</span></label>'
      + '<button type="button" class="pro-button" data-action="photo" disabled>Ajouter la photo d’exemple</button>'
      + '<figure class="pro-photo" data-photo-preview hidden><div aria-hidden="true"></div><figcaption>Colis illustratif</figcaption></figure>'
      + '<p class="pro-muted pro-small" data-photo-info role="status" hidden></p>'
      + '<button type="button" class="pro-button" data-action="gps">Ajouter des coordonnées fictives</button>'
      + '<p class="pro-muted pro-small" data-gps-info role="status" hidden></p></div></details>'
      + '<details class="pro-disclosure" data-proof-extras><summary>Note ou remise à un tiers</summary><div class="pro-disclosure-body">'
      + '<label class="pro-field" data-proof-note><span>Note de remise</span><textarea name="note" maxlength="500" rows="2"></textarea></label>'
      + '<label class="pro-field"><span>Nom du tiers autorisé</span><input name="thirdParty" autocomplete="off" maxlength="100"></label>'
      + '<label class="pro-check"><input type="checkbox" name="thirdPartyAuthorized"><span>J’ai vérifié l’autorisation de ce tiers.</span></label>'
      + '</div></details>'
      + '<button type="submit" class="pro-button pro-button--solid">Enregistrer la preuve</button></form></section>';
  }

  function incidentCard(item) {
    return '<section class="pro-card" id="tentative"><h2>Colis non remis</h2>'
      + para(item.status.parcel === 'waiting'
        ? 'Enregistrez la tentative si l’enlèvement n’a pas eu lieu.'
        : 'Si la remise n’a pas eu lieu, enregistrez la tentative et suivez les consignes de retour.')
      + '<form class="pro-form" data-pro-form="failed">'
      + '<label class="pro-field"><span>Situation</span><select name="reason" required>'
      + '<option value="">Choisir une situation</option><option value="absent">Destinataire absent</option>'
      + '<option value="refused">Refus du colis</option><option value="high_risk">Validation renforcée indisponible</option>'
      + '<option value="other">Autre motif</option></select></label>'
      + '<label class="pro-field"><span>Note de tentative</span><textarea name="note" rows="2" maxlength="500" required></textarea></label>'
      + '<button type="submit" class="pro-button pro-button--solid">Enregistrer la non-remise</button></form></section>';
  }

  function resolution(item) {
    const parcel = item.status?.parcel;
    const eligible = canAttempt(item);
    const failed = canFail(item);
    const choices = eligible && failed ? '<div class="pro-choice-group" aria-label="Issue de la remise" role="group">'
      + '<button type="button" class="pro-choice" data-resolution-choice="received" aria-pressed="' + (resolutionChoice === 'received') + '">Colis remis</button>'
      + '<button type="button" class="pro-choice" data-resolution-choice="failed" aria-pressed="' + (resolutionChoice === 'failed') + '">Colis non remis</button></div>' : '';
    const received = eligible ? '<div data-resolution-panel="received"'
      + (failed && resolutionChoice !== 'received' ? ' hidden' : '') + '>' + alternativeCard(item) + '</div>' : '';
    const notReceived = failed ? '<div data-resolution-panel="failed"'
      + (eligible && resolutionChoice !== 'failed' ? ' hidden' : '') + '>' + incidentCard(item) + '</div>' : '';
    const guidance = eligible && policy ? para('Délais de simulation : tentative ' + policy.normalSeconds
      + ' s, preuve alternative ' + policy.alternativeSeconds + ' s, disponibilité du livreur ' + policy.releaseSeconds
      + ' s après une remise effective et autorisée.', 'pro-muted pro-small') : '';
    const status = !eligible && !failed ? '<section class="pro-card">' + para(
      ['waiting', 'collected'].includes(parcel) ? 'La preuve de remise est disponible pendant le trajet vers le destinataire.' : stateLabel('parcel', parcel))
      + (parcel === 'not_delivered' && item.returnNeeded ? button('Confirmer le retour', 'return', true)
        : link('Retour à la mission', route('mission', item.reference), true)) + '</section>' : '';
    return intro('Preuve et incident', item.reference) + choices + received + notReceived + status
      + '<details class="pro-disclosure"><summary>Détails de la livraison</summary><div class="pro-disclosure-body">'
      + displayStatuses(item) + guidance + '</div></details>';
  }

  function initSignature() {
    signatureCanvas = content.querySelector('[data-signature]');
    if (!signatureCanvas) return;
    const canvas = signatureCanvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2a1b11';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let activePointer;
    function xy(event) {
      const r = canvas.getBoundingClientRect();
      return [(event.clientX - r.left) * canvas.width / r.width, (event.clientY - r.top) * canvas.height / r.height];
    }
    canvas.addEventListener('pointerdown', (event) => {
      if (activePointer != null) return;
      activePointer = event.pointerId;
      canvas.setPointerCapture(activePointer);
      ctx.beginPath();
      ctx.moveTo(...xy(event));
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerId !== activePointer) return;
      ctx.lineTo(...xy(event));
      ctx.stroke();
      if (!hasSignature) {
        hasSignature = true;
        content.querySelector('[data-signature-info]').textContent = 'Signature capturée.';
      }
    });
    const release = (event) => {
      if (event.pointerId === activePointer) activePointer = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
  }

  function drawPage(item) {
    delivery = item;
    setNav(item.reference);
    hasSignature = false;
    proofPhoto = undefined;
    proofGps = undefined;
    const views = { mission: legacyMission, scan: legacyScanner, code: legacyCode };
    if (legacy) {
      views[page](item);
    } else {
      content.innerHTML = resolution(item);
      initSignature();
      const proofForm = content.querySelector('[data-pro-form="alternative"]');
      if (proofForm) updateProofFields(proofForm);
    }
  }

  async function load() {
    await refreshNetwork();
    if (page === 'home') {
      await dashboard();
    } else {
      const ref = Kiya.reference();
      const item = await Kiya.get(ref, 'pro');
      if (!item) throw new Error('Mission indisponible sur cet appareil.');
      if (page === 'resolution') policy = await Kiya.settings();
      drawPage(item);
    }
  }

  const actionMessages = {
    start: 'Mission démarrée.',
    identify: 'Référence du colis reconnue.',
    pickup: 'Collecte enregistrée.',
    transit: 'Trajet vers le destinataire démarré.',
    'receipt-qr': 'Remise confirmée par QR.',
    'receipt-code': 'Remise confirmée par code.',
    alternative: 'Remise déclarée. La validation reste à vérifier.',
    failed: 'Tentative de livraison enregistrée.',
    return: 'Retour physique enregistré.',
    cash: 'Encaissement déclaré. La vérification est en attente.',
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
      feedback.focus();
    } catch (error) {
      announce(error?.message || 'Cette opération n’a pas pu être enregistrée.', 'error');
      feedback.focus();
    } finally {
      busy = false;
      content.removeAttribute('aria-busy');
      void refreshNetwork();
    }
  }

  function clearSignature() {
    if (!signatureCanvas) return;
    signatureCanvas.getContext('2d')?.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height);
    hasSignature = false;
    content.querySelector('[data-signature-info]').textContent = 'Signature effacée.';
  }

  function updateProofFields(form) {
    const method = form.elements.method.value;
    const strongerProof = delivery.risk === 'intermediate' && !delivery.authorized;
    form.querySelector('[data-signature-group]').hidden = method !== 'signature' && !strongerProof;
    const requiredNote = method === 'independent' || method === 'exception';
    form.elements.note.required = requiredNote;
    const note = form.querySelector('[data-proof-note]');
    const extras = form.querySelector('[data-proof-extras]');
    if (requiredNote) extras.before(note);
    else extras.querySelector('.pro-disclosure-body').prepend(note);
    if (method === 'photo' || strongerProof) form.querySelector('[data-proof-photo]').open = true;
  }

  function captureGps() {
    proofGps = { latitude: 6.356, longitude: 2.404 };
    const info = content.querySelector('[data-gps-info]');
    info.textContent = 'Coordonnées fictives ajoutées à la preuve.';
    info.hidden = false;
  }

  function updatePhotoConsent(allowed) {
    content.querySelector('[data-action="photo"]').disabled = !allowed;
    if (allowed) return;
    proofPhoto = undefined;
    content.querySelector('[data-photo-preview]').hidden = true;
    content.querySelector('[data-photo-info]').hidden = true;
  }

  function addPhotoSample() {
    if (!content.querySelector('[name="photoConsent"]').checked) return;
    proofPhoto = 'photo-colis-demo';
    content.querySelector('[data-photo-preview]').hidden = false;
    const info = content.querySelector('[data-photo-info]');
    info.textContent = 'Photo d’exemple ajoutée à la preuve.';
    info.hidden = false;
  }

  function alternativeInput(form) {
    const { elements } = form;
    return {
      received: elements.received.checked,
      method: elements.method.value,
      note: elements.note.value.trim(),
      signature: hasSignature ? signatureCanvas.toDataURL('image/png') : undefined,
      photo: elements.photoConsent.checked ? proofPhoto : undefined,
      photoConsent: elements.photoConsent.checked,
      gps: proofGps,
      thirdParty: elements.thirdParty.value.trim(),
      thirdPartyAuthorized: elements.thirdPartyAuthorized.checked,
    };
  }

  content.addEventListener('change', (event) => {
    const field = event.target;
    if (field.name === 'photoConsent') updatePhotoConsent(field.checked);
    if (field.name === 'method' && field.form?.dataset.proForm === 'alternative') updateProofFields(field.form);
  });

  content.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.matches('[data-pro-form]')) return;
    event.preventDefault();
    const { elements } = form;
    const action = form.dataset.proForm;
    if (action === 'qr') {
      void act(elements.type.value, { value: elements.value.value.trim(), received: elements.received.checked });
    } else if (action === 'receipt-code') {
      void act(action, { code: elements.code.value.trim(), received: elements.received.checked });
    } else if (action === 'alternative') {
      const proof = alternativeInput(form);
      if (proof.method === 'signature' && !proof.signature) {
        announce('Demandez au destinataire de signer ou choisissez une autre preuve.', 'error');
        feedback.focus();
      } else if (proof.method === 'photo' && !proof.photo) {
        announce('Ajoutez une photo avec l’accord du destinataire.', 'error');
        feedback.focus();
      } else if (proof.thirdParty && !proof.thirdPartyAuthorized) {
        announce('Vérifiez l’autorisation du tiers avant de déclarer la remise.', 'error');
        feedback.focus();
      } else {
        void act(action, proof);
      }
    } else if (action === 'failed') {
      void act(action, { reason: elements.reason.value, note: elements.note.value.trim() });
    } else if (action === 'cash') {
      void act(action, { amount: Number(elements.amount.value) });
    }
  });

  content.addEventListener('click', async (event) => {
    const choice = event.target.closest('[data-resolution-choice]');
    if (choice) {
      resolutionChoice = choice.dataset.resolutionChoice;
      content.querySelectorAll('[data-resolution-choice]').forEach((option) => {
        option.setAttribute('aria-pressed', String(option === choice));
      });
      content.querySelectorAll('[data-resolution-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.resolutionPanel !== resolutionChoice;
      });
      return;
    }
    const contact = event.target.closest('[data-contact-toggle]');
    if (contact) {
      const details = document.getElementById(contact.getAttribute('aria-controls'));
      details.hidden = !details.hidden;
      contact.setAttribute('aria-expanded', String(!details.hidden));
      return;
    }
    const qrTab = event.target.closest('[data-qr-type]');
    if (qrTab) {
      legacyQrType(qrTab.dataset.qrType);
      return;
    }
    const control = event.target.closest('[data-action]');
    if (!control) return;
    const action = control.dataset.action;
    if (action === 'clear-signature') clearSignature();
    else if (action === 'gps') captureGps();
    else if (action === 'photo') addPhotoSample();
    else if (action === 'availability') {
      if (busy) return;
      busy = true;
      const next = control.dataset.next;
      try {
        await Kiya.setCourier(next);
        await dashboard();
        content.querySelector('[data-action="availability"]')?.focus();
      } catch (error) {
        announce(error?.message || 'La disponibilité ne peut pas être modifiée.', 'error');
        feedback.focus();
      } finally {
        busy = false;
      }
    } else if (action === 'start-job') {
      if (busy) return;
      busy = true;
      try {
        const item = await Kiya.act(control.dataset.reference, 'start', {}, 'pro');
        location.href = route('mission', item.reference);
      } catch (error) {
        announce(error?.message || 'Impossible de démarrer cette mission.', 'error');
        feedback.focus();
      } finally {
        busy = false;
      }
    } else {
      void act(action, {});
    }
  });

  queueControl?.addEventListener('click', () => {
    network.open = true;
    network.querySelector('summary').focus();
  });

  syncButton.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    syncButton.disabled = true;
    try {
      const synced = await Kiya.sync();
      const summary = synced.sent + ' transmise(s) · ' + synced.pending + ' en attente · ' + synced.failed + ' à revoir';
      announce('Synchronisation : ' + summary + '.', synced.pending || synced.failed ? 'queued' : '');
      await load();
    } catch (error) {
      announce(error?.message || 'La mise à jour de la file simulée a échoué.', 'error');
    } finally {
      busy = false;
      syncButton.disabled = false;
    }
  });
  offlineSwitch.addEventListener('change', async () => {
    if (busy) {
      offlineSwitch.checked = !Kiya.isOnline();
      return;
    }
    busy = true;
    offlineSwitch.disabled = true;
    try {
      await Kiya.setOffline(offlineSwitch.checked);
      await refreshNetwork();
      if (page === 'home') await dashboard();
      announce(Kiya.isOnline() ? 'Connexion simulée rétablie.' : 'Mode hors connexion simulé.');
    } catch (error) {
      announce(error?.message || 'Impossible de changer le mode de simulation.', 'error');
      await refreshNetwork();
    } finally {
      busy = false;
      offlineSwitch.disabled = false;
    }
  });
  window.addEventListener('kiya:sync', refreshNetwork);

  if (page === 'home') {
    const revenues = document.getElementById('revenus');
    const showRevenues = () => {
      if (location.hash !== '#revenus') return;
      revenues.open = true;
      revenues.scrollIntoView({ block: 'nearest' });
    };
    document.querySelector('a[href="#revenus"]').addEventListener('click', () => { revenues.open = true; });
    window.addEventListener('hashchange', showRevenues);
    showRevenues();
  }

  if (!Kiya) {
    offlineSwitch.disabled = true;
    announce('La démonstration n’a pas pu être chargée.', 'error');
    return;
  }
  load().catch((error) => {
    announce(error?.message || 'Impossible de lire cette mission.', 'error');
    if (!legacy) content.insertAdjacentHTML('beforeend', link('Retour aux missions', route('home')));
  });
})();
