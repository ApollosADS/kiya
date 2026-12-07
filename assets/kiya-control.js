(() => {
  const mode = document.body.dataset.control;
  const api = window.Kiya;
  const byId = (id) => document.getElementById(id);
  const formatNumber = new Intl.NumberFormat('fr-BJ', { maximumFractionDigits: 1 });
  const formatDate = new Intl.DateTimeFormat('fr-BJ', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Porto-Novo'
  });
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
  const reminderNames = {
    reminder: 'Première relance', retry: 'Deuxième relance', supervision: 'Transmission à la supervision',
    'manual-reminder': 'Relance manuelle'
  };
  const roleNames = { client: 'KIYA Client', guest: 'KIYA Guest', pro: 'KIYA Pro', control: 'KIYA Control', system: 'Plateforme' };
  const riskNames = { standard: 'Standard', medium: 'Intermédiaire', intermediate: 'Intermédiaire', high: 'Élevé', financial: 'Financier' };
  const incidentNames = {
    absent: 'Destinataire absent', refusal: 'Colis refusé', refused: 'Colis refusé',
    phone: 'Téléphone indisponible', sms: 'SMS indisponible', camera: 'Caméra indisponible',
    network: 'Connexion indisponible', offline: 'Connexion indisponible', third_party: 'Tiers autorisé',
    'third-party': 'Tiers autorisé', disputed: 'Réception contestée', other: 'Autre difficulté'
  };
  const param = new URLSearchParams(location.search);
  const preferredReference = param.get('ref') ?? param.get('reference') ?? '';
  let activeReference = '';
  let deliveries = [];
  let orderGroup = 'all';
  let courierState;

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
  }

  function dateLabel(value) {
    if (!value) return '—';
    const timestamp = new Date(value);
    return Number.isFinite(timestamp.getTime()) ? formatDate.format(timestamp) : '—';
  }

  function knownLabel(dictionary, key) {
    return dictionary[key] ?? String(key ?? '—').replaceAll('_', ' ').replaceAll('-', ' ');
  }

  function badge(cycle, value) {
    const tone = {
      handed_over: 'success', confirmed: 'success', available: 'success', eligible: 'success', settled: 'success',
      disputed: 'danger', not_delivered: 'danger', held: 'danger', unavailable: 'danger',
      review: 'attention', assigned: 'attention', on_mission: 'attention', in_transit: 'attention'
    }[value] ?? 'neutral';
    return '<span class="control-badge" data-tone="' + tone + '">' + escapeHtml(api.label(cycle, value)) + '</span>';
  }

  function renderRows(id, rows, columns, empty) {
    byId(id).innerHTML = rows.length ? rows.join('') : '<tr><td colspan="' + columns + '">' + escapeHtml(empty) + '</td></tr>';
  }

  function setMessage(id, message, error = false) {
    const element = byId(id);
    element.textContent = message;
    element.classList.toggle('control-error-text', error);
    if (id === 'control-error') element.hidden = !message;
  }

  function referenceLink(reference) {
    const href = document.body.dataset.ordersUrl + '?ref=' + encodeURIComponent(reference) + '#dossier';
    return '<a href="' + escapeHtml(href) + '">Ouvrir le dossier</a>';
  }

  function rowAction(reference, label) {
    return '<button type="button" class="btn btn-secondary control-small" data-reference="' + escapeHtml(reference) + '">' + escapeHtml(label) + '</button>';
  }

  function meaningfulException(delivery) {
    return Boolean(delivery.incident)
      || ['review', 'disputed'].includes(delivery.status.validation)
      || delivery.proofs?.some((proof) => ['signature', 'photo', 'phone', 'call', 'exception', 'alternative'].includes(proof.method)
        || proof.hasPhoto || proof.hasSignature || proof.thirdParty);
  }

  function exceptionLabel(delivery) {
    if (delivery.incident) return knownLabel(incidentNames, delivery.incident.reason);
    if (delivery.status.validation === 'disputed') return 'Réception contestée';
    if (delivery.status.parcel === 'not_delivered') return 'Retour à organiser';
    if (delivery.status.validation === 'review') return 'Preuves à examiner';
    if (delivery.reminders?.some(({ kind }) => ['supervision', 'escalation', 'escalate'].includes(kind))) return 'Transmission à la supervision';
    return 'Confirmation attendue';
  }

  function canAssign(delivery) {
    return delivery.status.parcel === 'waiting' && !delivery.courierName && delivery.status.courier !== 'assigned';
  }

  function needsAttention(delivery) {
    const { parcel, validation } = delivery.status;
    return (parcel === 'not_delivered' && delivery.returnNeeded) || ['review', 'disputed'].includes(validation)
      || (parcel === 'handed_over' && validation === 'pending');
  }

  function renderDispatch() {
    const term = byId('dispatch-search').value.trim().toUpperCase();
    const assigns = deliveries.filter(canAssign).filter(delivery => matchesSearch(delivery, term));
    const exceptions = deliveries.filter(delivery => needsAttention(delivery) && matchesSearch(delivery, term));
    const couriers = new Set([...defaultCouriers, ...deliveries.map(({ courierName }) => courierName).filter(Boolean)]);
    const choices = byId('assignment-course');
    const selected = choices.value;
    choices.innerHTML = '<option value="">' + (assigns.length ? 'Choisir une course' : 'Aucune course à affecter') + '</option>'
      + assigns.map(({ reference, item }) => '<option value="' + escapeHtml(reference) + '">' + escapeHtml(reference + ' · ' + item) + '</option>').join('');
    const preferred = preferredReference.toUpperCase();
    if (assigns.some(({ reference }) => reference === preferred)) choices.value = preferred;
    else if (assigns.some(({ reference }) => reference === selected)) choices.value = selected;
    updateAssignmentAvailability();
    byId('control-overview').innerHTML = [
      ['Courses à affecter', assigns.length],
      ['Remises en vérification', deliveries.filter(({ status }) => status.parcel === 'handed_over' && ['pending','review'].includes(status.validation)).length],
      ['Contestations', deliveries.filter(({ status }) => status.validation === 'disputed').length],
      ['Retours à traiter', deliveries.filter(({ status, returnNeeded }) => status.parcel === 'not_delivered' && returnNeeded).length]
    ].map(([label, value]) => '<div><span>' + label + '</span><strong>' + value + '</strong></div>').join('');

    document.querySelectorAll('[data-legacy-courier]').forEach(card => {
      const name = card.dataset.legacyCourier;
      const count = deliveries.filter(({ courierName, status }) => courierName === name && ['assigned','on_mission'].includes(status.courier)).length;
      card.querySelector('.load-text').textContent = count + '/10';
      card.querySelector('[data-courier-state]').textContent = name === courierState?.name
        ? api.label('courier', courierState.state) : 'Équipe KIYA';
    });

    renderRows('dispatch-queue', exceptions.map((delivery) => '<tr><th scope="row">' + escapeHtml(delivery.reference) + '</th><td>'
      + badge('parcel', delivery.status.parcel) + '</td><td>' + badge('validation', delivery.status.validation)
      + '</td><td>' + escapeHtml(exceptionLabel(delivery)) + '</td><td>' + referenceLink(delivery.reference) + '</td></tr>'),
    5, 'Aucune situation à traiter.');

    renderRows('courier-rates', [...couriers].map((name) => {
      const assigned = deliveries.filter(({ courierName }) => courierName === name);
      const exceptionCount = assigned.filter(meaningfulException).length;
      const rate = assigned.length ? formatNumber.format(exceptionCount / assigned.length * 100) + ' %' : '—';
      return '<tr><th scope="row">' + escapeHtml(name) + '</th><td>' + assigned.length + '</td><td>' + exceptionCount + '</td><td>' + rate + '</td></tr>';
    }), 4, 'Aucune affectation.');
  }

  function updateAssignmentAvailability() {
    const form = byId('assignment-form');
    const courier = form.elements.namedItem('courier');
    const course = form.elements.namedItem('reference');
    const available = courierState?.state === 'available';
    const selectedCourse = deliveries.some(delivery => delivery.reference === course.value && canAssign(delivery));
    if (available && [...courier.options].some(option => option.value === courierState.name)) courier.value = courierState.name;
    [...courier.options].forEach(option => {
      option.disabled = Boolean(courierState?.name && available && option.value !== courierState.name);
    });
    const button = form.querySelector('button[type="submit"]');
    button.disabled = !(available && selectedCourse && courier.value === courierState.name);
    const hint = byId('assignment-hint');
    hint.textContent = !deliveries.some(canAssign)
      ? 'Aucune course en attente ne peut être affectée pour le moment.'
      : !available
        ? 'Le livreur de démonstration est en mission. Il redeviendra disponible après la clôture de sa course.'
        : !selectedCourse
          ? 'Choisissez une course disponible pour poursuivre.'
          : 'Affectation simulée avec le livreur disponible.';
  }

  function calculateProductivity(form) {
    const ids = ['prod-previous', 'prod-current', 'prod-daily', 'prod-total'];
    if (!form.checkValidity()) {
      ids.forEach((id) => { byId(id).value = '—'; });
      return;
    }
    const inputValue = (name) => form.elements.namedItem(name).valueAsNumber;
    const incidents = inputValue('couriers') * inputValue('deliveries') * inputValue('difficulty') / 100;
    const previous = incidents * inputValue('previous');
    const current = incidents * inputValue('current');
    const daily = previous - current;
    const results = [previous, current, daily, daily * inputValue('days')];
    ids.forEach((id, index) => {
      const sign = results[index] < 0 ? '−' : '';
      const minutes = Math.abs(results[index]);
      const hours = Math.floor(minutes / 60);
      const remainder = minutes - hours * 60;
      const roundedRemainder = Math.round(remainder * 10) / 10;
      const duration = roundedRemainder === 60
        ? formatNumber.format(hours + 1) + ' h'
        : [hours ? formatNumber.format(hours) + ' h' : '', roundedRemainder || !hours ? formatNumber.format(roundedRemainder) + ' min' : ''].filter(Boolean).join(' ');
      byId(id).value = sign + duration + (index < 3 ? '/j' : '');
    });
  }

  function matchesSearch(delivery, term) {
    return [delivery.reference, delivery.item, delivery.courierName, delivery.pickup, delivery.recipient?.name,
      delivery.recipient?.address].some(value => String(value ?? '').toUpperCase().includes(term));
  }

  function renderOrders() {
    const term = byId('orders-search').value.trim().toUpperCase();
    const filter = byId('orders-filter').value;
    const matchesFilter = (delivery) => {
      const { status, returnNeeded } = delivery;
      if (filter === 'review') return ['review', 'pending'].includes(status.validation) && status.parcel === 'handed_over';
      if (filter === 'disputed') return status.validation === 'disputed';
      if (filter === 'return') return status.parcel === 'not_delivered' && returnNeeded;
      if (filter === 'hold') return status.finance === 'held';
      return true;
    };
    const groups = {
      all: () => true,
      waiting: status => status.parcel === 'waiting' && status.courier !== 'on_mission',
      active: status => ['collected', 'in_transit'].includes(status.parcel) || status.courier === 'on_mission',
      completed: status => status.parcel === 'handed_over' && status.validation === 'confirmed',
      incident: status => ['not_delivered', 'returned'].includes(status.parcel)
    };
    const matching = deliveries.filter((delivery) => matchesSearch(delivery, term)
      && groups[orderGroup](delivery.status) && matchesFilter(delivery));
    document.querySelectorAll('[data-orders-filter]').forEach(button => {
      button.dataset.label ||= button.textContent;
      const group = button.dataset.ordersFilter;
      button.textContent = button.dataset.label + ' (' + deliveries.filter(delivery => groups[group](delivery.status)).length + ')';
      button.setAttribute('aria-pressed', String(group === orderGroup));
    });
    renderRows('orders-list', matching.map((delivery) => {
      const route = [formatLocation(delivery.pickup), formatLocation(delivery.recipient)].filter(Boolean).join(' → ');
      return '<tr><th scope="row"><button type="button" class="legacy-order-ref" data-reference="' + escapeHtml(delivery.reference)
        + '">' + escapeHtml(delivery.reference) + '</button></th><td>' + escapeHtml(route) + '</td><td>'
        + escapeHtml(delivery.courierName || 'À affecter') + '</td><td>' + badge('parcel', delivery.status.parcel)
        + '</td><td class="legacy-amount">' + formatNumber.format(delivery.amount ?? 0) + ' FCFA</td></tr>';
    }), 5, 'Aucune livraison ne correspond à ces filtres.');
    document.querySelectorAll('#orders-list [data-reference]').forEach((button) => {
      if (button.dataset.reference === activeReference) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }

  function setActionAvailability(formId, actions) {
    byId(formId).querySelectorAll('button[type="submit"]').forEach((button) => {
      button.hidden = !actions.has(button.value);
    });
    byId(formId).hidden = !actions.size;
  }

  function formatLocation(value) {
    if (value && typeof value === 'object') return value.address ?? value.name ?? '';
    return value ?? '';
  }

  function renderCase(delivery) {
    byId('dossier').hidden = false;
    byId('case-heading').textContent = 'Dossier ' + delivery.reference;
    byId('case-amount').textContent = formatNumber.format(delivery.amount ?? 0) + ' FCFA';
    byId('case-identification').value = delivery.identificationQr || '';
    byId('case-history').innerHTML = [...delivery.history].reverse().map(({ action, time }) =>
      '<li><strong>' + escapeHtml(knownLabel(actionNames, action)) + '</strong><time datetime="'
      + escapeHtml(time) + '">' + escapeHtml(dateLabel(time)) + '</time></li>').join('');
    const origin = formatLocation(delivery.pickup);
    const destination = formatLocation(delivery.recipient);
    const route = origin && destination ? origin + ' → ' + destination : origin || destination;
    byId('case-route').textContent = [
      delivery.item, route, delivery.courierName, 'Risque ' + knownLabel(riskNames, delivery.risk).toLowerCase(),
      delivery.handedOverAt ? 'Remise déclarée le ' + dateLabel(delivery.handedOverAt) : '',
      delivery.authorized ? 'Remise exceptionnelle autorisée' : ''
    ].filter(Boolean).join(' · ');
    byId('case-cycles').innerHTML = Object.entries(cycleNames).map(([cycle, label]) =>
      '<div><span>' + label + '</span>' + badge(cycle, delivery.status[cycle]) + '</div>').join('');
    const incident = byId('case-incident');
    incident.hidden = !delivery.incident;
    if (delivery.incident) {
      const { reason, note, time } = delivery.incident;
      incident.textContent = [knownLabel(incidentNames, reason), note, dateLabel(time)].filter(Boolean).join(' · ');
    }

    const proofs = delivery.proofs ?? [];
    byId('case-proofs').innerHTML = proofs.length ? '<ul class="control-records">' + proofs.map((proof) => {
      const attributes = [
        proof.hasSignature ? 'Signature recueillie' : '',
        proof.hasPhoto ? (proof.photoConsent ? 'Photo autorisée' : 'Photo jointe') : '',
        proof.gps ? 'Position GPS enregistrée' : '',
        proof.thirdParty ? 'Remise à un tiers autorisé' : '', proof.note
      ].filter(Boolean);
      return '<li><strong>' + escapeHtml(methodNames[proof.method] || api.label('method', proof.method)) + '</strong><span class="muted"> · '
        + escapeHtml(dateLabel(proof.time)) + '</span>' + (attributes.length ? '<p>' + escapeHtml(attributes.join(' · ')) + '</p>' : '') + '</li>';
    }).join('') + '</ul>' : '<p class="muted">Aucune preuve enregistrée.</p>';

    const reminders = delivery.reminders ?? [];
    byId('case-reminders').innerHTML = reminders.length ? '<ul class="control-records">' + reminders.map(({ kind, time, channel }) =>
      '<li><strong>' + escapeHtml(knownLabel(reminderNames, kind)) + '</strong><span class="muted"> · '
        + escapeHtml([dateLabel(time), channel].filter(Boolean).join(' · ')) + '</span></li>').join('') + '</ul>'
      : '<p class="muted">Aucune relance consignée.</p>';

    const { parcel, validation } = delivery.status;
    const actions = new Set();
    if (parcel === 'not_delivered' && delivery.returnNeeded) actions.add('return');
    if (['collected', 'in_transit'].includes(parcel) && (delivery.risk === 'high' || delivery.risk === 'financial' || isCash(delivery)) && !delivery.authorized) actions.add('authorize');
    if (parcel === 'handed_over') {
      actions.add('dispute');
      if (validation !== 'confirmed') {
        actions.add('confirm');
        actions.add('review');
        actions.add('escalate');
      }
      if (['pending','review'].includes(validation)) actions.add('remind');
    }
    setActionAvailability('case-form', actions);
    const needsNote = ['authorize', 'confirm', 'dispute', 'review', 'escalate'].some(action => actions.has(action));
    byId('case-note').hidden = !needsNote;
    const secondary = ['review', 'dispute', 'remind', 'escalate'].some(action => actions.has(action));
    byId('case-actions-secondary').hidden = !secondary;
    if (!secondary) byId('case-actions-secondary').open = false;
    const dispatchLink = byId('case-dispatch');
    dispatchLink.hidden = !canAssign(delivery);
    dispatchLink.href = document.body.dataset.dispatchUrl + '?ref='
      + encodeURIComponent(delivery.reference) + '#assignment-heading';
  }

  function isCash(delivery) {
    return ['cash', 'cod', 'cash_on_delivery', 'cash-on-delivery'].includes(delivery.payment);
  }

  function paymentLabel(delivery) {
    const method = isCash(delivery) ? 'À la livraison'
      : knownLabel({ prepaid: 'Prépayé', mobile_money: 'Mobile Money', mobile: 'Mobile Money', online: 'En ligne', momoweb: 'MomoWeb' }, delivery.payment);
    const state = knownLabel({
      pending: isCash(delivery) ? 'À encaisser' : 'Paiement attendu', verified: 'Vérifié', paid: 'Payé', collected: isCash(delivery) ? 'À contrôler' : 'Encaissé',
      unpaid: 'Non encaissé', confirmed: 'Confirmé', not_required: 'Sans encaissement', failed: 'Échoué'
    }, delivery.paymentState);
    return method + (delivery.paymentState ? ' · ' + state : '');
  }

  function renderFinance() {
    renderRows('finance-list', deliveries.map((delivery) => '<tr><th scope="row">' + escapeHtml(delivery.reference) + '</th><td>'
      + formatNumber.format(delivery.amount ?? 0) + ' FCFA</td><td>' + escapeHtml(paymentLabel(delivery)) + '</td><td>'
      + badge('validation', delivery.status.validation) + '</td><td>' + badge('finance', delivery.status.finance) + '</td><td>'
      + rowAction(delivery.reference, 'Contrôler') + '</td></tr>'), 6, 'Aucun règlement à examiner.');
  }

  function renderFinanceDetail(delivery) {
    byId('finance-detail').hidden = false;
    byId('finance-detail-heading').textContent = 'Contrôle du dossier ' + delivery.reference;
    byId('finance-current').textContent = paymentLabel(delivery) + ' · ' + api.label('finance', delivery.status.finance);
    const actions = new Set();
    const { finance } = delivery.status;
    if (isCash(delivery) && delivery.paymentState === 'collected') actions.add('verify-payment');
    if (delivery.manualHold) actions.add('unhold');
    if (finance === 'pending' || finance === 'eligible') actions.add('hold');
    if (finance === 'eligible') actions.add('settle');
    setActionAvailability('finance-form', actions);
    const noteActions = actions.has('hold') || actions.has('unhold');
    byId('finance-note').hidden = !noteActions;
    byId('finance-options').hidden = !noteActions;
    if (!noteActions) byId('finance-options').open = false;
    byId('finance-primary-actions').hidden = !['verify-payment', 'settle'].some(action => actions.has(action));
    const next = byId('finance-next');
    const { parcel, validation } = delivery.status;
    next.hidden = false;
    next.textContent = finance === 'settled' ? 'Règlement consigné dans la démonstration.'
      : ['review', 'disputed'].includes(validation) ? 'Règlement suspendu jusqu’à la décision de supervision.'
        : parcel !== 'handed_over' ? 'En attente de la remise du colis.'
          : validation !== 'confirmed' ? 'Attendre la confirmation du destinataire. Le silence ne vaut pas validation.'
            : isCash(delivery) && delivery.paymentState === 'collected' ? 'Contrôler l’encaissement déclaré avant de poursuivre.'
              : finance === 'eligible' ? 'Le dossier est prêt pour le règlement simulé.'
                : 'Vérifier le paiement avant de poursuivre.';
  }

  function renderAudit() {
    const term = byId('audit-search').value.trim().toUpperCase();
    const events = deliveries.filter(({ reference }) => reference.toUpperCase().includes(term))
      .flatMap(({ reference, history }) => (history ?? []).map((event) => ({ ...event, reference })))
      .sort((first, second) => new Date(second.time) - new Date(first.time));
    renderRows('audit-list', events.map(({ reference, action, role, time, note }) =>
      '<tr><td>' + escapeHtml(dateLabel(time)) + '</td><th scope="row">' + escapeHtml(reference)
        + '</th><td>' + escapeHtml(knownLabel(roleNames, role)) + '</td><td>'
        + escapeHtml(knownLabel(actionNames, action)) + '</td><td>' + escapeHtml(note || '—') + '</td></tr>'),
    5, 'Aucun événement trouvé.');
  }

  async function refresh() {
    deliveries = await api.list('control');
    const notification = document.querySelector('[data-control-notifications]');
    if (notification) {
      const openCases = deliveries.filter(needsAttention).length;
      notification.textContent = openCases;
      notification.hidden = !openCases;
    }
    if (mode === 'dispatch') {
      courierState = await api.courierState();
      renderDispatch();
    }
    if (mode === 'orders') renderOrders();
    if (mode === 'finance') renderFinance();
    if (mode === 'audit') renderAudit();
    if (activeReference && (mode === 'orders' || mode === 'finance')) {
      const selected = deliveries.find(({ reference }) => reference === activeReference);
      if (selected) {
        if (mode === 'orders') renderCase(selected);
        else renderFinanceDetail(selected);
      }
    }
  }

  async function openDelivery(reference, reveal = true) {
    const status = mode === 'orders' ? 'case-status' : 'finance-status';
    const form = byId(mode === 'orders' ? 'case-form' : 'finance-form');
    try {
      const delivery = await api.get(reference, 'control');
      activeReference = delivery.reference;
      if (mode === 'orders') { renderCase(delivery); renderOrders(); }
      if (mode === 'finance') renderFinanceDetail(delivery);
      if (reveal) {
        form.reset();
        setMessage(status, '');
        byId(mode === 'orders' ? 'case-heading' : 'finance-detail-heading').focus();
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
        buttons.forEach((button) => { button.disabled = true; });
        await handler(new FormData(form), event.submitter?.value);
      } catch (error) {
        setMessage(statusId, error.message, true);
      } finally {
        form.removeAttribute('aria-busy');
        buttons.forEach((button) => { button.disabled = false; });
        if (mode === 'dispatch') updateAssignmentAvailability();
      }
    });
  }

  function requireNote(note) {
    if (!note) throw new Error('Indiquez le motif ou les preuves qui justifient cette décision.');
  }

  function bindDispatch() {
    const assignment = byId('assignment-form');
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
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', () => calculateProductivity(form));
    calculateProductivity(form);
  }

  function bindDossiers() {
    const orders = mode === 'orders';
    const assignedForm = orders ? 'case-form' : 'finance-form';
    const status = orders ? 'case-status' : 'finance-status';
    byId(orders ? 'orders-list' : 'finance-list').addEventListener('click', (event) => {
      const trigger = event.target.closest('button[data-reference]');
      if (trigger) void openDelivery(trigger.dataset.reference);
    });
    if (orders) {
      byId('orders-search').addEventListener('input', renderOrders);
      byId('orders-filter').addEventListener('change', renderOrders);
      document.querySelectorAll('[data-orders-filter]').forEach(button => {
        button.addEventListener('click', () => {
          orderGroup = button.dataset.ordersFilter;
          renderOrders();
        });
      });
    } else {
      byId('partner-search').addEventListener('input', event => {
        const term = event.target.value.trim().toUpperCase();
        document.querySelectorAll('#partner-directory article, #partner-rates tbody tr').forEach(item => {
          item.hidden = !item.textContent.toUpperCase().includes(term);
        });
      });
    }
    bindAction(assignedForm, status, async (values, action) => {
      if (!action || !activeReference) return;
      const note = String(values.get('note') ?? '').trim();
      if (['authorize', 'confirm', 'dispute', 'hold', 'unhold', 'escalate', 'review'].includes(action)) requireNote(note);
      const outcome = ['confirm', 'dispute', 'review'].includes(action) ? action : null;
      const update = await api.act(activeReference, outcome ? 'review' : action, outcome ? { outcome, note } : { note }, 'control');
      if (orders) renderCase(update);
      else renderFinanceDetail(update);
      const form = byId(assignedForm);
      if (form.hidden || !form.contains(document.activeElement)) byId(orders ? 'case-heading' : 'finance-detail-heading').focus();
      form.reset();
      setMessage(status, 'Décision enregistrée pour ' + update.reference + '.');
      await refresh();
    });
  }

  async function bindAudit() {
    byId('audit-search').addEventListener('input', renderAudit);
    const form = byId('settings-form');
    const settings = await api.settings();
    Object.entries(settings).forEach(([key, value]) => {
      const field = form.elements.namedItem(key);
      if (field) field.value = value;
    });
    bindAction('clock-form', 'clock-status', async (_, value) => {
      const minutes = Number(value);
      if (![30, 120, 1440].includes(minutes)) return;
      const countReminders = () => deliveries.reduce((sum, { reminders }) => sum + (reminders?.length ?? 0), 0);
      const previousCount = countReminders();
      const { time: simulatedTime } = await api.advanceClock(minutes);
      await refresh();
      const added = Math.max(0, countReminders() - previousCount);
      const time = { 30: '30 min', 120: '2 h', 1440: '24 h' }[minutes];
      const result = added > 0
        ? added + (added === 1 ? ' événement d’échéance consigné.' : ' événements d’échéance consignés.')
        : 'Aucune nouvelle échéance pour les dossiers en attente.';
      setMessage('clock-status', 'Horloge avancée de ' + time + ' (' + dateLabel(simulatedTime) + '). ' + result);
    });

    bindAction('settings-form', 'settings-status', async (values) => {
      const delays = Object.fromEntries([...values].map(([key, value]) => [key, Number(value)]));
      const { normalSeconds, alternativeSeconds, releaseSeconds, reminderMinutes, retryMinutes, supervisionMinutes } = delays;
      if (normalSeconds >= alternativeSeconds || alternativeSeconds >= releaseSeconds
          || reminderMinutes >= retryMinutes || retryMinutes >= supervisionMinutes) {
        throw new Error('Les étapes de chaque groupe doivent suivre un ordre croissant.');
      }
      await api.saveSettings(delays);
      setMessage('settings-status', 'Délais enregistrés.');
    });
    document.querySelectorAll('#clock-form button, #settings-form button').forEach(button => { button.disabled = false; });
  }

  async function start() {
    if (!api) throw new Error('Les outils de la maquette KIYA n’ont pas chargé. Vérifiez la présence des fichiers dans le dossier puis rechargez la page.');
    const refreshButton = document.querySelector('[data-control-refresh]');
    refreshButton?.addEventListener('click', async () => {
      refreshButton.disabled = true;
      try {
        await refresh();
        const status = document.querySelector('[data-control-refresh-status]');
        if (status) status.textContent = 'Données de démonstration actualisées.';
      } catch (error) { setMessage('control-error', error.message, true); }
      finally { refreshButton.disabled = false; }
    });
    window.addEventListener('focus', () => { void refresh().catch(error => setMessage('control-error', error.message, true)); });
    window.addEventListener('storage', (event) => {
      if (event.key && event.key.toLowerCase().includes('kiya')) void refresh().catch(error => setMessage('control-error', error.message, true));
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void refresh().catch(error => setMessage('control-error', error.message, true));
    });
    if (mode === 'dispatch') bindDispatch();
    if (mode === 'orders' || mode === 'finance') bindDossiers();
    await refresh();
    if (mode === 'audit') await bindAudit();
    if (preferredReference && (mode === 'orders' || mode === 'finance')) await openDelivery(preferredReference);
  }

  start().catch((error) => setMessage('control-error', error.message, true));
})();
