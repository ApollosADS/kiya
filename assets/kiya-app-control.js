/* KIYA Control — back-office (supervision, commandes, finances, audit).
   Reprend la logique de kiya-control.js avec les composants v2. */
(() => {
  'use strict';
  const mode = document.body.dataset.control;
  const api = window.Kiya;
  const byId = (id) => document.getElementById(id);
  const formatNumber = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Porto-Novo' });
  const cycleNames = { parcel: 'Colis', validation: 'Validation', courier: 'Livreur', finance: 'Règlement' };
  const defaultCouriers = ['Moussa Kora', 'Sèna Dossou', 'Rachid Bello', 'Koffi Agossa'];
  const methodNames = {
    qr: 'QR de réception', otp: 'Code de réception', code: 'Code de réception',
    link: 'Lien sécurisé', guest: 'Confirmation du destinataire', signature: 'Signature',
    photo: 'Photo', phone: 'Vérification par téléphone', call: 'Vérification par téléphone',
    alternative: 'Preuve alternative', exception: 'Preuve alternative', admin: 'Décision de supervision'
  };
  const actionNames = {
    create: 'Création de la livraison', assign: 'Affectation', start: 'Mission démarrée', identify: 'Colis identifié',
    pickup: 'Enlèvement confirmé', alternative: 'Remise avec preuve alternative', failed: 'Tentative sans remise',
    'receipt-qr': 'Validation du QR de réception', 'receipt-code': 'Validation du code de réception', cash: 'Encaissement déclaré',
    'start-transit': 'Départ en livraison', transit: 'Départ en livraison', arrive: 'Arrivée',
    handover: 'Remise déclarée', 'confirm-link': 'Confirmation depuis le lien sécurisé',
    'confirm-qr': 'Validation du QR de réception', 'confirm-code': 'Validation du code de réception',
    'not-delivered': 'Tentative sans remise', authorize: 'Autorisation exceptionnelle',
    review: 'Examen par la supervision', return: 'Retour enregistré', remind: 'Relance simulée',
    escalate: 'Transmission à la supervision', 'verify-payment': 'Encaissement contrôlé',
    hold: 'Règlement suspendu', unhold: 'Suspension levée', settle: 'Règlement consigné',
    dispute: 'Contestation', reminder: 'Première relance', retry: 'Deuxième relance', supervision: 'Transmission à la supervision',
    'manual-reminder': 'Relance manuelle', confirm: 'Confirmation du destinataire', contact: 'Demande de contact',
    resend: 'Renvoi du code demandé', 'rejected-proof': 'Justificatif refusé'
  };
  const reminderNames = { reminder: 'Première relance', retry: 'Deuxième relance', supervision: 'Transmission à la supervision', 'manual-reminder': 'Relance manuelle' };
  const roleNames = { client: 'KIYA Client', guest: 'KIYA Guest', pro: 'KIYA Pro', control: 'KIYA Control', system: 'Plateforme' };
  const roleIcons = { client: 'user', guest: 'message-circle', pro: 'bike', control: 'shield-check', system: 'layers' };
  const riskNames = { standard: 'Standard', medium: 'Intermédiaire', intermediate: 'Intermédiaire', high: 'Élevé', financial: 'Financier' };
  const incidentNames = {
    absent: 'Destinataire absent', refusal: 'Colis refusé', refused: 'Colis refusé', high_risk: 'Validation renforcée indisponible',
    phone: 'Téléphone indisponible', sms: 'SMS indisponible', camera: 'Caméra indisponible',
    network: 'Connexion indisponible', offline: 'Connexion indisponible', third_party: 'Tiers autorisé',
    'third-party': 'Tiers autorisé', disputed: 'Réception contestée', other: 'Autre difficulté',
    independent: 'Confirmation indépendante', exception: 'Exception à vérifier', signature: 'Signature à vérifier', photo: 'Photo à vérifier'
  };
  /* Couleur + icône par valeur d'état (jamais la couleur seule) */
  const TONES = {
    handed_over: ['done', 'circle-check'], confirmed: ['done', 'circle-check'], available: ['done', 'circle-check'],
    eligible: ['done', 'circle-check'], settled: ['done', 'circle-check'],
    disputed: ['error', 'circle-x'], not_delivered: ['error', 'circle-x'], held: ['error', 'lock'], unavailable: ['error', 'circle-x'],
    review: ['pending', 'clock'], pending: ['pending', 'clock'], waiting: ['pending', 'clock'],
    assigned: ['accepted', 'user'], on_mission: ['transit', 'bike'], in_transit: ['transit', 'bike'], collected: ['transit', 'package'],
    returned: ['offline', 'history']
  };
  const param = new URLSearchParams(location.search);
  const preferredReference = param.get('ref') ?? param.get('reference') ?? '';
  let activeReference = '';
  let deliveries = [];
  let orderGroup = 'all';
  let courierState;

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const icon = (name, cls = 'k-icon--sm') => '<i data-k-icon="' + name + '" class="' + cls + '"></i>';
  const paint = (root) => window.KiyaDS?.renderIcons(root || document);
  const money = (v) => formatNumber.format(v ?? 0).replace(/ | /g, ' ') + ' FCFA';

  function dateLabel(value) {
    if (!value) return '—';
    const t = new Date(value);
    return Number.isFinite(t.getTime()) ? formatDate.format(t) : '—';
  }
  const knownLabel = (dict, key) => dict[key] ?? String(key ?? '—').replaceAll('_', ' ').replaceAll('-', ' ');

  function badge(cycle, value) {
    const [kind, ic] = TONES[value] ?? ['outline', ''];
    return '<span class="k-badge k-badge--' + kind + '">' + (ic ? icon(ic) : '') + escapeHtml(api.label(cycle, value) || value || '—') + '</span>';
  }

  function renderRows(id, rows, columns, empty) {
    const body = byId(id);
    body.innerHTML = rows.length ? rows.join('') : '<tr class="k-table__empty"><td colspan="' + columns + '">' + escapeHtml(empty) + '</td></tr>';
    paint(body);
  }

  function setMessage(id, message, error = false) {
    const element = byId(id);
    if (!element) return;
    if (id === 'control-error') {
      element.hidden = !message;
      element.querySelector('div').textContent = message;
      return;
    }
    element.textContent = message;
    element.classList.toggle('k-status-line--error', error);
    if (message && !error) KiyaDS.toast(message, { type: 'success' });
  }

  const referenceLink = (reference) => '<a class="k-btn k-btn--sm" href="' + escapeHtml(document.body.dataset.ordersUrl + '?ref=' + encodeURIComponent(reference) + '#dossier') + '">Ouvrir' + icon('chevron-right') + '</a>';
  const rowAction = (reference, label) => '<button type="button" class="k-btn k-btn--sm" data-reference="' + escapeHtml(reference) + '">' + escapeHtml(label) + '</button>';

  function meaningfulException(d) {
    return Boolean(d.incident) || ['review', 'disputed'].includes(d.status.validation)
      || d.proofs?.some((p) => ['signature', 'photo', 'phone', 'call', 'exception', 'alternative'].includes(p.method) || p.hasPhoto || p.hasSignature || p.thirdParty);
  }

  function exceptionLabel(d) {
    if (d.incident) return knownLabel(incidentNames, d.incident.reason);
    if (d.status.validation === 'disputed') return 'Réception contestée';
    if (d.status.parcel === 'not_delivered') return 'Retour à organiser';
    if (d.status.validation === 'review') return 'Preuves à examiner';
    if (d.reminders?.some(({ kind }) => ['supervision', 'escalation', 'escalate'].includes(kind))) return 'Transmission à la supervision';
    return 'Confirmation attendue';
  }

  const canAssign = (d) => d.status.parcel === 'waiting' && !d.courierName && d.status.courier !== 'assigned';
  function needsAttention(d) {
    const { parcel, validation } = d.status;
    return (parcel === 'not_delivered' && d.returnNeeded) || ['review', 'disputed'].includes(validation) || (parcel === 'handed_over' && validation === 'pending');
  }
  const matchesSearch = (d, term) => [d.reference, d.item, d.courierName, d.pickup, d.recipient?.name, d.recipient?.address]
    .some((v) => String(v ?? '').toUpperCase().includes(term));
  const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  /* ---------- Supervision ---------- */
  function kpi(label, value, ic, meta) {
    return '<div class="k-kpi"><span class="k-kpi__label">' + icon(ic) + escapeHtml(label) + '</span><span class="k-kpi__value">' + value + '</span>'
      + (meta ? '<span class="k-kpi__meta">' + escapeHtml(meta) + '</span>' : '') + '</div>';
  }

  function renderDispatch() {
    const term = byId('dispatch-search').value.trim().toUpperCase();
    const assigns = deliveries.filter(canAssign).filter((d) => matchesSearch(d, term));
    const exceptions = deliveries.filter((d) => needsAttention(d) && matchesSearch(d, term));
    const couriers = new Set([...defaultCouriers, ...deliveries.map(({ courierName }) => courierName).filter(Boolean)]);
    const choices = byId('assignment-course');
    const selected = choices.value;
    choices.innerHTML = '<option value="">' + (assigns.length ? 'Choisir une course' : 'Aucune course à affecter') + '</option>'
      + assigns.map(({ reference, item }) => '<option value="' + escapeHtml(reference) + '">' + escapeHtml(reference + ' · ' + item) + '</option>').join('');
    const preferred = preferredReference.toUpperCase();
    if (assigns.some(({ reference }) => reference === preferred)) choices.value = preferred;
    else if (assigns.some(({ reference }) => reference === selected)) choices.value = selected;
    updateAssignmentAvailability();

    const active = deliveries.filter(({ status }) => ['collected', 'in_transit'].includes(status.parcel) || status.courier === 'on_mission').length;
    byId('control-overview').innerHTML = [
      kpi('Courses à affecter', deliveries.filter(canAssign).length, 'inbox', 'En attente d’un livreur'),
      kpi('En cours', active, 'bike', 'Suivi GPS actif'),
      kpi('Remises à vérifier', deliveries.filter(({ status }) => status.parcel === 'handed_over' && ['pending', 'review'].includes(status.validation)).length, 'clock', 'Confirmation attendue'),
      kpi('Contestations', deliveries.filter(({ status }) => status.validation === 'disputed').length, 'triangle-alert', 'À arbitrer'),
      kpi('Retours à traiter', deliveries.filter(({ status, returnNeeded }) => status.parcel === 'not_delivered' && returnNeeded).length, 'history', 'Colis non remis')
    ].join('');
    paint(byId('control-overview'));

    document.querySelectorAll('[data-legacy-courier]').forEach((card) => {
      const name = card.dataset.legacyCourier;
      const count = deliveries.filter(({ courierName, status }) => courierName === name && ['assigned', 'on_mission'].includes(status.courier)).length;
      card.querySelector('.load-text').textContent = count + '/10';
      card.querySelector('.k-progress span').style.width = (count * 10) + '%';
      const stateSlot = card.querySelector('[data-courier-state]');
      if (name === courierState?.name) stateSlot.innerHTML = badge('courier', courierState.state);
      else stateSlot.innerHTML = '<span class="k-badge k-badge--outline">Équipe KIYA</span>';
      paint(stateSlot);
    });

    renderRows('dispatch-queue', exceptions.map((d) => '<tr><td class="k-table__ref">' + escapeHtml(d.reference) + '</td><td>'
      + badge('parcel', d.status.parcel) + '</td><td>' + badge('validation', d.status.validation)
      + '</td><td>' + escapeHtml(exceptionLabel(d)) + '</td><td class="is-num">' + referenceLink(d.reference) + '</td></tr>'),
    5, 'Aucune situation à traiter. Tout est sous contrôle.');

    renderRows('courier-rates', [...couriers].map((name) => {
      const assigned = deliveries.filter(({ courierName }) => courierName === name);
      const exceptionCount = assigned.filter(meaningfulException).length;
      const rate = assigned.length ? formatNumber.format(exceptionCount / assigned.length * 100) + ' %' : '—';
      return '<tr><td><span class="k-row" style="--k-gap:8px"><span class="k-avatar k-avatar--sm">' + escapeHtml(initials(name)) + '</span>' + escapeHtml(name)
        + '</span></td><td class="is-num">' + assigned.length + '</td><td class="is-num">' + exceptionCount + '</td><td class="is-num">' + rate + '</td></tr>';
    }), 4, 'Aucune affectation.');
  }

  function updateAssignmentAvailability() {
    const form = byId('assignment-form');
    const courier = form.elements.namedItem('courier');
    const course = form.elements.namedItem('reference');
    const available = courierState?.state === 'available';
    const selectedCourse = deliveries.some((d) => d.reference === course.value && canAssign(d));
    if (available && [...courier.options].some((o) => o.value === courierState.name)) courier.value = courierState.name;
    [...courier.options].forEach((o) => { o.disabled = Boolean(courierState?.name && available && o.value !== courierState.name); });
    form.querySelector('button[type="submit"]').disabled = !(available && selectedCourse && courier.value === courierState.name);
    byId('assignment-hint').textContent = !deliveries.some(canAssign)
      ? 'Aucune course en attente ne peut être affectée pour le moment.'
      : !available ? 'Le livreur de démonstration est en mission. Il redeviendra disponible après la clôture de sa course.'
        : !selectedCourse ? 'Choisissez une course disponible pour poursuivre.'
          : 'Affectation simulée avec le livreur disponible.';
  }

  function calculateProductivity(form) {
    const ids = ['prod-previous', 'prod-current', 'prod-daily', 'prod-total'];
    if (!form.checkValidity()) { ids.forEach((id) => { byId(id).value = '—'; }); return; }
    const v = (name) => form.elements.namedItem(name).valueAsNumber;
    const incidents = v('couriers') * v('deliveries') * v('difficulty') / 100;
    const previous = incidents * v('previous');
    const current = incidents * v('current');
    const daily = previous - current;
    [previous, current, daily, daily * v('days')].forEach((value, index) => {
      const sign = value < 0 ? '−' : '';
      const minutes = Math.abs(value);
      const hours = Math.floor(minutes / 60);
      const rest = Math.round((minutes - hours * 60) * 10) / 10;
      const duration = rest === 60 ? formatNumber.format(hours + 1) + ' h'
        : [hours ? formatNumber.format(hours) + ' h' : '', rest || !hours ? formatNumber.format(rest) + ' min' : ''].filter(Boolean).join(' ');
      byId(ids[index]).value = sign + duration + (index < 3 ? '/j' : '');
    });
  }

  /* ---------- Commandes ---------- */
  const formatLocation = (value) => value && typeof value === 'object' ? value.address ?? value.name ?? '' : value ?? '';

  function renderOrders() {
    const term = byId('orders-search').value.trim().toUpperCase();
    const filter = byId('orders-filter').value;
    const matchesFilter = ({ status, returnNeeded }) => {
      if (filter === 'review') return ['review', 'pending'].includes(status.validation) && status.parcel === 'handed_over';
      if (filter === 'disputed') return status.validation === 'disputed';
      if (filter === 'return') return status.parcel === 'not_delivered' && returnNeeded;
      if (filter === 'hold') return status.finance === 'held';
      return true;
    };
    const groups = {
      all: () => true,
      waiting: (s) => s.parcel === 'waiting' && s.courier !== 'on_mission',
      active: (s) => ['collected', 'in_transit'].includes(s.parcel) || s.courier === 'on_mission',
      completed: (s) => s.parcel === 'handed_over' && s.validation === 'confirmed',
      incident: (s) => ['not_delivered', 'returned'].includes(s.parcel)
    };
    const matching = deliveries.filter((d) => matchesSearch(d, term) && groups[orderGroup](d.status) && matchesFilter(d));
    document.querySelectorAll('[data-orders-filter]').forEach((button) => {
      const group = button.dataset.ordersFilter;
      button.querySelector('.k-chip__count').textContent = deliveries.filter((d) => groups[group](d.status)).length;
      button.setAttribute('aria-pressed', String(group === orderGroup));
    });
    renderRows('orders-list', matching.map((d) => {
      const route = [formatLocation(d.pickup), formatLocation(d.recipient)].filter(Boolean).join(' → ');
      const courier = d.courierName
        ? '<span class="k-row" style="--k-gap:8px"><span class="k-avatar k-avatar--sm">' + escapeHtml(initials(d.courierName)) + '</span>' + escapeHtml(d.courierName) + '</span>'
        : '<span class="k-muted">À affecter</span>';
      return '<tr data-reference="' + escapeHtml(d.reference) + '"' + (d.reference === activeReference ? ' aria-selected="true"' : '') + '><td><button type="button" class="k-table__btn" data-reference="' + escapeHtml(d.reference) + '">'
        + escapeHtml(d.reference) + '</button></td><td class="k-wrap">' + escapeHtml(route) + '</td><td>' + courier + '</td><td>' + badge('parcel', d.status.parcel)
        + '</td><td class="is-num">' + money(d.amount) + '</td></tr>';
    }), 5, 'Aucune livraison ne correspond à ces filtres.');
  }

  function setActionAvailability(formId, actions) {
    byId(formId).querySelectorAll('button[type="submit"]').forEach((b) => { b.hidden = !actions.has(b.value); });
    byId(formId).hidden = !actions.size;
  }
  const isCash = (d) => ['cash', 'cod', 'cash_on_delivery', 'cash-on-delivery'].includes(d.payment);

  function renderCase(d) {
    byId('dossier').hidden = false;
    byId('dossier-empty').hidden = true;
    byId('case-heading').textContent = 'Dossier ' + d.reference;
    byId('case-amount').textContent = money(d.amount);
    byId('case-badge').innerHTML = badge('parcel', d.status.parcel);
    byId('case-identification').value = d.identificationQr || '';
    byId('case-history').innerHTML = [...(d.history ?? [])].reverse().map(({ action, time, role }) =>
      '<li class="k-tl is-done"><span class="k-tl__mark">' + icon(roleIcons[role] || 'check') + '</span><div><div class="k-tl__title">' + escapeHtml(knownLabel(actionNames, action))
      + '</div><div class="k-tl__time">' + escapeHtml(dateLabel(time)) + (role ? ' · ' + escapeHtml(knownLabel(roleNames, role)) : '') + '</div></div></li>').join('');
    const origin = formatLocation(d.pickup);
    const destination = formatLocation(d.recipient);
    byId('case-route').innerHTML = '<i class="is-pick"></i><span><b>Collecte</b> · ' + escapeHtml(origin || '—') + '</span><i class="is-drop"></i><span><b>Destination</b> · ' + escapeHtml(destination || '—') + '</span>';
    byId('case-meta').textContent = [d.item, d.courierName || 'Livreur à affecter', 'Risque ' + knownLabel(riskNames, d.risk).toLowerCase(),
      d.handedOverAt ? 'Remise déclarée le ' + dateLabel(d.handedOverAt) : '', d.authorized ? 'Remise exceptionnelle autorisée' : ''].filter(Boolean).join(' · ');
    byId('case-cycles').innerHTML = Object.entries(cycleNames).map(([cycle, label]) => '<div><dt>' + label + '</dt><dd>' + badge(cycle, d.status[cycle]) + '</dd></div>').join('');
    const incident = byId('case-incident');
    incident.hidden = !d.incident;
    if (d.incident) {
      const { reason, note, time } = d.incident;
      incident.querySelector('div').textContent = [knownLabel(incidentNames, reason), note, dateLabel(time)].filter(Boolean).join(' · ');
    }

    const proofs = d.proofs ?? [];
    byId('case-proofs').innerHTML = proofs.length ? '<ul class="k-records">' + proofs.map((p) => {
      const attrs = [p.hasSignature ? 'Signature recueillie' : '', p.hasPhoto ? (p.photoConsent ? 'Photo autorisée' : 'Photo jointe') : '',
        p.gps ? 'Position GPS enregistrée' : '', p.thirdParty ? 'Remise à un tiers autorisé' : '', p.note].filter(Boolean);
      return '<li><b>' + escapeHtml(methodNames[p.method] || api.label('method', p.method)) + '</b> · ' + escapeHtml(dateLabel(p.time))
        + (attrs.length ? '<br>' + escapeHtml(attrs.join(' · ')) : '') + '</li>';
    }).join('') + '</ul>' : '<p class="k-body-sm">Aucune preuve enregistrée.</p>';

    const reminders = d.reminders ?? [];
    byId('case-reminders').innerHTML = reminders.length ? '<ul class="k-records">' + reminders.map(({ kind, time, channel }) =>
      '<li><b>' + escapeHtml(knownLabel(reminderNames, kind)) + '</b> · ' + escapeHtml([dateLabel(time), channel].filter(Boolean).join(' · ')) + '</li>').join('') + '</ul>'
      : '<p class="k-body-sm">Aucune relance consignée.</p>';

    const { parcel, validation } = d.status;
    const actions = new Set();
    if (parcel === 'not_delivered' && d.returnNeeded) actions.add('return');
    if (['collected', 'in_transit'].includes(parcel) && (d.risk === 'high' || d.risk === 'financial' || isCash(d)) && !d.authorized) actions.add('authorize');
    if (parcel === 'handed_over') {
      actions.add('dispute');
      if (validation !== 'confirmed') { actions.add('confirm'); actions.add('review'); actions.add('escalate'); }
      if (['pending', 'review'].includes(validation)) actions.add('remind');
    }
    setActionAvailability('case-form', actions);
    byId('case-note').hidden = !['authorize', 'confirm', 'dispute', 'review', 'escalate'].some((a) => actions.has(a));
    const secondary = ['review', 'dispute', 'remind', 'escalate'].some((a) => actions.has(a));
    byId('case-actions-secondary').hidden = !secondary;
    if (!secondary) byId('case-actions-secondary').open = false;
    const dispatchLink = byId('case-dispatch');
    dispatchLink.hidden = !canAssign(d);
    dispatchLink.href = document.body.dataset.dispatchUrl + '?ref=' + encodeURIComponent(d.reference) + '#assignment-heading';
    paint(byId('dossier'));
  }

  /* ---------- Finances ---------- */
  function paymentLabel(d) {
    const method = isCash(d) ? 'À la livraison'
      : knownLabel({ prepaid: 'Mobile Money prépayé', mobile_money: 'Mobile Money', mobile: 'Mobile Money', online: 'En ligne', momoweb: 'MomoWeb' }, d.payment);
    const state = knownLabel({
      pending: isCash(d) ? 'À encaisser' : 'Paiement attendu', verified: 'Vérifié', paid: 'Payé', collected: isCash(d) ? 'À contrôler' : 'Encaissé',
      unpaid: 'Non encaissé', confirmed: 'Confirmé', not_required: 'Sans encaissement', failed: 'Échoué'
    }, d.paymentState);
    return method + (d.paymentState ? ' · ' + state : '');
  }

  function renderFinance() {
    const totals = deliveries.reduce((acc, d) => {
      acc.all += d.amount ?? 0;
      if (d.status.finance === 'settled') acc.settled += d.amount ?? 0;
      if (d.status.finance === 'eligible') acc.eligible += d.amount ?? 0;
      if (d.status.finance === 'held') acc.held += 1;
      return acc;
    }, { all: 0, settled: 0, eligible: 0, held: 0 });
    const kpis = byId('finance-overview');
    if (kpis) {
      kpis.innerHTML = kpi('Volume des dossiers', money(totals.all).replace(' FCFA', '<small>FCFA</small>'), 'wallet', deliveries.length + ' livraison(s)')
        + kpi('Prêt au règlement', money(totals.eligible).replace(' FCFA', '<small>FCFA</small>'), 'circle-check', 'Remise confirmée')
        + kpi('Réglé', money(totals.settled).replace(' FCFA', '<small>FCFA</small>'), 'banknote', 'Consigné dans la démo')
        + kpi('Suspensions', totals.held, 'lock', 'Règlements bloqués');
      paint(kpis);
    }
    renderRows('finance-list', deliveries.map((d) => '<tr data-reference="' + escapeHtml(d.reference) + '"' + (d.reference === activeReference ? ' aria-selected="true"' : '') + '><td class="k-table__ref">' + escapeHtml(d.reference) + '</td><td class="is-num">'
      + money(d.amount) + '</td><td class="k-wrap">' + escapeHtml(paymentLabel(d)) + '</td><td>' + badge('validation', d.status.validation) + '</td><td>'
      + badge('finance', d.status.finance) + '</td><td class="is-num">' + rowAction(d.reference, 'Contrôler') + '</td></tr>'), 6, 'Aucun règlement à examiner.');
  }

  function renderFinanceDetail(d) {
    byId('finance-detail').hidden = false;
    byId('finance-empty').hidden = true;
    byId('finance-detail-heading').textContent = 'Dossier ' + d.reference;
    byId('finance-amount').textContent = money(d.amount);
    byId('finance-current').innerHTML = '<div><dt>Paiement</dt><dd>' + escapeHtml(paymentLabel(d)) + '</dd></div><div><dt>Validation</dt><dd>' + badge('validation', d.status.validation)
      + '</dd></div><div><dt>Règlement</dt><dd>' + badge('finance', d.status.finance) + '</dd></div>';
    const actions = new Set();
    const { finance } = d.status;
    if (isCash(d) && d.paymentState === 'collected') actions.add('verify-payment');
    if (d.manualHold) actions.add('unhold');
    if (finance === 'pending' || finance === 'eligible') actions.add('hold');
    if (finance === 'eligible') actions.add('settle');
    setActionAvailability('finance-form', actions);
    const noteActions = actions.has('hold') || actions.has('unhold');
    byId('finance-note').hidden = !noteActions;
    byId('finance-options').hidden = !noteActions;
    if (!noteActions) byId('finance-options').open = false;
    byId('finance-primary-actions').hidden = !['verify-payment', 'settle'].some((a) => actions.has(a));
    const { parcel, validation } = d.status;
    byId('finance-next').querySelector('div').textContent = finance === 'settled' ? 'Règlement consigné dans la démonstration.'
      : ['review', 'disputed'].includes(validation) ? 'Règlement suspendu jusqu’à la décision de supervision.'
        : parcel !== 'handed_over' ? 'En attente de la remise du colis.'
          : validation !== 'confirmed' ? 'Attendre la confirmation du destinataire. Le silence ne vaut pas validation.'
            : isCash(d) && d.paymentState === 'collected' ? 'Contrôler l’encaissement déclaré avant de poursuivre.'
              : finance === 'eligible' ? 'Le dossier est prêt pour le règlement simulé.' : 'Vérifier le paiement avant de poursuivre.';
    paint(byId('finance-detail'));
  }

  /* ---------- Audit ---------- */
  function renderAudit() {
    const term = byId('audit-search').value.trim().toUpperCase();
    const events = deliveries.filter(({ reference }) => reference.toUpperCase().includes(term))
      .flatMap(({ reference, history }) => (history ?? []).map((e) => ({ ...e, reference })))
      .sort((a, b) => new Date(b.time) - new Date(a.time));
    byId('audit-count').textContent = events.length + ' événement(s)';
    renderRows('audit-list', events.map(({ reference, action, role, time, note }) =>
      '<tr><td class="k-num">' + escapeHtml(dateLabel(time)) + '</td><td class="k-table__ref">' + escapeHtml(reference)
        + '</td><td><span class="k-row" style="--k-gap:8px">' + icon(roleIcons[role] || 'user') + escapeHtml(knownLabel(roleNames, role)) + '</span></td><td>'
        + escapeHtml(knownLabel(actionNames, action)) + '</td><td class="k-wrap">' + escapeHtml(note || '—') + '</td></tr>'),
    5, 'Aucun événement trouvé.');
  }

  /* ---------- Chargement ---------- */
  async function refresh() {
    deliveries = await api.list('control');
    const openCases = deliveries.filter(needsAttention).length;
    document.querySelectorAll('[data-control-notifications]').forEach((n) => { n.textContent = openCases; n.hidden = !openCases; });
    if (mode === 'dispatch') { courierState = await api.courierState(); renderDispatch(); }
    if (mode === 'orders') renderOrders();
    if (mode === 'finance') renderFinance();
    if (mode === 'audit') renderAudit();
    if (activeReference && (mode === 'orders' || mode === 'finance')) {
      const selected = deliveries.find(({ reference }) => reference === activeReference);
      if (selected) mode === 'orders' ? renderCase(selected) : renderFinanceDetail(selected);
    }
  }

  async function openDelivery(reference, reveal = true) {
    const status = mode === 'orders' ? 'case-status' : 'finance-status';
    const form = byId(mode === 'orders' ? 'case-form' : 'finance-form');
    try {
      const d = await api.get(reference, 'control');
      activeReference = d.reference;
      if (mode === 'orders') { renderCase(d); renderOrders(); }
      if (mode === 'finance') { renderFinanceDetail(d); renderFinance(); }
      if (reveal) {
        form.reset();
        setMessage(status, '');
        byId(mode === 'orders' ? 'case-heading' : 'finance-detail-heading').focus({ preventScroll: true });
        if (window.matchMedia('(max-width: 1180px)').matches) byId(mode === 'orders' ? 'dossier' : 'finance-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (error) {
      setMessage('control-error', error.message, true);
    }
  }

  function bindAction(formId, statusId, handler) {
    const form = byId(formId);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (form.getAttribute('aria-busy') === 'true') return;
      const buttons = [...form.querySelectorAll('button[type="submit"]:not(:disabled)')];
      try {
        form.setAttribute('aria-busy', 'true');
        buttons.forEach((b) => { b.disabled = true; });
        await handler(new FormData(form), event.submitter?.value);
      } catch (error) {
        setMessage(statusId, error.message, true);
      } finally {
        form.removeAttribute('aria-busy');
        buttons.forEach((b) => { b.disabled = false; });
        if (mode === 'dispatch') updateAssignmentAvailability();
      }
    });
  }

  function requireNote(note) { if (!note) throw new Error('Indiquez le motif ou les preuves qui justifient cette décision.'); }

  function bindDispatch() {
    byId('dispatch-search').addEventListener('input', renderDispatch);
    byId('assignment-course').addEventListener('change', updateAssignmentAvailability);
    bindAction('assignment-form', 'assignment-status', async (values) => {
      const reference = values.get('reference');
      if (!reference) throw new Error('Choisissez la course à affecter.');
      await api.act(reference, 'assign', { courier: values.get('courier') }, 'control');
      setMessage('assignment-status', 'Course ' + reference + ' affectée.');
      await refresh();
    });
    const form = byId('productivity-form');
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('input', () => calculateProductivity(form));
    calculateProductivity(form);
  }

  function bindDossiers() {
    const orders = mode === 'orders';
    const formId = orders ? 'case-form' : 'finance-form';
    const status = orders ? 'case-status' : 'finance-status';
    byId(orders ? 'orders-list' : 'finance-list').addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-reference]');
      if (trigger) void openDelivery(trigger.dataset.reference);
    });
    if (orders) {
      byId('orders-search').addEventListener('input', renderOrders);
      byId('orders-filter').addEventListener('change', renderOrders);
      document.querySelectorAll('[data-orders-filter]').forEach((b) => b.addEventListener('click', () => { orderGroup = b.dataset.ordersFilter; renderOrders(); }));
    } else {
      byId('partner-search').addEventListener('input', (e) => {
        const term = e.target.value.trim().toUpperCase();
        document.querySelectorAll('#partner-directory article, #partner-rates tbody tr').forEach((item) => { item.hidden = !item.textContent.toUpperCase().includes(term); });
      });
    }
    bindAction(formId, status, async (values, action) => {
      if (!action || !activeReference) return;
      const note = String(values.get('note') ?? '').trim();
      if (['authorize', 'confirm', 'dispute', 'hold', 'unhold', 'escalate', 'review'].includes(action)) requireNote(note);
      const outcome = ['confirm', 'dispute', 'review'].includes(action) ? action : null;
      const update = await api.act(activeReference, outcome ? 'review' : action, outcome ? { outcome, note } : { note }, 'control');
      orders ? renderCase(update) : renderFinanceDetail(update);
      const form = byId(formId);
      if (form.hidden || !form.contains(document.activeElement)) byId(orders ? 'case-heading' : 'finance-detail-heading').focus({ preventScroll: true });
      form.reset();
      setMessage(status, 'Décision enregistrée pour ' + update.reference + '.');
      await refresh();
    });
  }

  async function bindAudit() {
    byId('audit-search').addEventListener('input', renderAudit);
    const form = byId('settings-form');
    const settings = await api.settings();
    Object.entries(settings).forEach(([key, value]) => { const f = form.elements.namedItem(key); if (f) f.value = value; });
    bindAction('clock-form', 'clock-status', async (_, value) => {
      const minutes = Number(value);
      if (![30, 120, 1440].includes(minutes)) return;
      const countReminders = () => deliveries.reduce((sum, { reminders }) => sum + (reminders?.length ?? 0), 0);
      const before = countReminders();
      const { time: simulatedTime } = await api.advanceClock(minutes);
      await refresh();
      const added = Math.max(0, countReminders() - before);
      const label = { 30: '30 min', 120: '2 h', 1440: '24 h' }[minutes];
      byId('clock-now').textContent = dateLabel(simulatedTime);
      setMessage('clock-status', 'Horloge avancée de ' + label + '. ' + (added > 0
        ? added + (added === 1 ? ' événement d’échéance consigné.' : ' événements d’échéance consignés.')
        : 'Aucune nouvelle échéance pour les dossiers en attente.'));
    });
    bindAction('settings-form', 'settings-status', async (values) => {
      const delays = Object.fromEntries([...values].map(([k, v]) => [k, Number(v)]));
      const { normalSeconds, alternativeSeconds, releaseSeconds, reminderMinutes, retryMinutes, supervisionMinutes } = delays;
      if (normalSeconds >= alternativeSeconds || alternativeSeconds >= releaseSeconds || reminderMinutes >= retryMinutes || retryMinutes >= supervisionMinutes) {
        throw new Error('Les étapes de chaque groupe doivent suivre un ordre croissant.');
      }
      await api.saveSettings(delays);
      setMessage('settings-status', 'Délais enregistrés.');
    });
    document.querySelectorAll('#clock-form button, #settings-form button').forEach((b) => { b.disabled = false; });
  }

  async function start() {
    if (!api) throw new Error('Les outils de la maquette KIYA n’ont pas chargé. Vérifiez la présence des fichiers dans le dossier puis rechargez la page.');
    const refreshButton = document.querySelector('[data-control-refresh]');
    refreshButton?.addEventListener('click', async () => {
      refreshButton.setAttribute('aria-busy', 'true');
      try { await refresh(); KiyaDS.toast('Données de démonstration actualisées.'); }
      catch (error) { setMessage('control-error', error.message, true); }
      finally { refreshButton.removeAttribute('aria-busy'); }
    });
    const quiet = () => { void refresh().catch((error) => setMessage('control-error', error.message, true)); };
    window.addEventListener('focus', quiet);
    window.addEventListener('storage', (e) => { if (e.key && e.key.toLowerCase().includes('kiya')) quiet(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) quiet(); });
    if (mode === 'dispatch') bindDispatch();
    if (mode === 'orders' || mode === 'finance') bindDossiers();
    await refresh();
    if (mode === 'audit') await bindAudit();
    if (preferredReference && (mode === 'orders' || mode === 'finance')) await openDelivery(preferredReference, false);
  }

  start().catch((error) => setMessage('control-error', error.message, true));
})();
