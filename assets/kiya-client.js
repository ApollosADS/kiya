(() => {
  const main = document.querySelector('[data-client-view]');
  if (!main) return;
  const api = window.Kiya;
  const byId = (id) => document.getElementById(id);
  const amountFormat = new Intl.NumberFormat('fr-FR');
  const money = (value) => amountFormat.format(Number(value) || 0) + ' FCFA';
  const serviceHelp = 'La simulation KIYA est indisponible. Ouvrez la page depuis le dossier de présentation.';
  const paymentLabels = {pending:'En attente', collected:'Encaissé, à vérifier', verified:'Vérifié'};
  const cycleLabels = {parcel:'Colis', validation:'Réception'};
  const riskHelp = {
    standard:'Une confirmation différée est possible après remise déclarée et collecte de preuves.',
    intermediate:'Une remise sans code ou QR nécessite des preuves renforcées.',
    high:'Un QR, un code valide ou une autorisation supervisée est nécessaire.',
    financial:'La réception et l’encaissement font l’objet de contrôles séparés.'
  };
  const statusLabel = (cycle, value) => value ? api.label(cycle, value) : 'En attente';
  const updateFormat = new Intl.DateTimeFormat('fr-BJ', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Porto-Novo'
  });

  const deliveryStages = [
    ['waiting', 'En attente'],
    ['collected', 'Enlevé'],
    ['in_transit', 'En livraison'],
    ['handed_over', 'Remise']
  ];
  const progressNotes = {
    waiting: 'Préparez votre colis pour l’enlèvement.',
    collected: 'Votre colis a été récupéré.',
    in_transit: 'Votre colis est en cours d’acheminement.',
    handed_over: 'La remise est déclarée. La réception reste à confirmer.',
    not_delivered: 'La tentative de remise n’a pas abouti.',
    returned: 'Le retour du colis a été enregistré.'
  };

  function parcelLabel(delivery) {
    return delivery.status.parcel === 'handed_over' && delivery.status.validation === 'confirmed'
      ? 'Réception confirmée'
      : statusLabel('parcel', delivery.status.parcel);
  }

  function formatUpdate(value) {
    return value && Number.isFinite(Date.parse(value)) ? updateFormat.format(new Date(value)) : '';
  }

  function text(tag, value) {
    const element = document.createElement(tag);
    element.textContent = value || '';
    return element;
  }

  function fact(label, value) {
    const row = document.createElement('div');
    row.append(text('dt', label), text('dd', value));
    return row;
  }

  function route(base, name, value) {
    const url = new URL(base, location.href);
    url.searchParams.set(name, value);
    return url.href;
  }

  function errorMessage(error) {
    return error && error.message && error.name !== 'TypeError' ? error.message : serviceHelp;
  }

  function report(id, message) {
    const target = byId(id);
    target.textContent = message;
  }

  async function copyValue(field, statusId, success) {
    try {
      await navigator.clipboard.writeText(field.value);
      report(statusId, success);
    } catch {
      field.focus();
      field.select();
      report(statusId, 'La valeur est sélectionnée. Utilisez la commande Copier de votre appareil.');
    }
  }

  function initCreate() {
    const form = byId('client-delivery-form');
    const submit = byId('client-create-submit');
    const cashField = byId('delivery-cash-field');
    const cash = byId('delivery-cash');
    const risk = byId('delivery-risk');
    const buttons = byId('payment-methods');
    const services = form.querySelectorAll('[data-service]');
    const optionsSummary = byId('client-option-summary');
    let previousRisk = 'standard';
    if (new URLSearchParams(location.search).get('sender') === 'partenaire') {
      const back = byId('client-create-back');
      back.href = back.dataset.partnerUrl;
      back.setAttribute('aria-label', 'Retour à l’espace partenaire');
      byId('sender-context').hidden = false;
    }

    function updateOptionsSummary() {
      const service = form.querySelector('[data-service][aria-pressed="true"]').dataset.service;
      const prepaid = buttons.querySelector('[aria-pressed="true"]').dataset.payment === 'prepaid';
      optionsSummary.textContent = [service === 'express' ? 'Express' : 'Standard', prepaid ? 'Mobile Money' : 'À la livraison'].join(' · ');
    }

    function updatePayment() {
      const mode = buttons.querySelector('[aria-pressed="true"]').dataset.payment;
      const collecting = mode === 'cash';
      cashField.hidden = !collecting;
      cash.required = collecting;
      cash.disabled = !collecting;
      if (collecting) {
        if (risk.value !== 'financial') previousRisk = risk.value;
        risk.value = 'financial';
      } else if (risk.value === 'financial') {
        risk.value = previousRisk;
      }
      risk.disabled = collecting;
      byId('delivery-risk-help').textContent = riskHelp[risk.value];
      updateOptionsSummary();
    }

    risk.addEventListener('change', () => {
      if (risk.value === 'financial') {
        buttons.querySelector('[data-payment="cash"]').click();
      } else {
        previousRisk = risk.value;
        byId('delivery-risk-help').textContent = riskHelp[risk.value];
      }
    });
    buttons.addEventListener('click', updatePayment);
    for (const service of services) service.addEventListener('click', updateOptionsSummary);
    form.addEventListener('invalid', (event) => {
      const options = event.target.closest('details');
      if (options) options.open = true;
    }, true);
    updatePayment();
    if (!api) {
      report('client-create-status', serviceHelp);
      return;
    }

    const phone = byId('recipient-phone');
    const backup = byId('recipient-backup');
    function validatePhone(field) {
      const digits = field.value.replace(/[^\d]/g, '');
      const valid = !field.value || (/^[+\d().\s-]+$/.test(field.value) && digits.length >= 8 && digits.length <= 15);
      field.setCustomValidity(valid ? '' : 'Saisissez un numéro de téléphone valide.');
    }
    for (const field of [phone, backup]) field.addEventListener('input', () => field.setCustomValidity(''));
    const example = byId('client-create-example');
    example.hidden = false;
    example.addEventListener('click', () => {
      const pickup = byId('delivery-pickup');
      if (!pickup.value || pickup.value === pickup.defaultValue) pickup.value = 'Ganhi, Cotonou';
      byId('delivery-destination').value ||= 'Haie Vive, Cotonou';
      byId('recipient-name').value = 'Destinataire Démo';
      phone.value = '+229 01 00 00 25 81';
      backup.value = '+229 01 00 00 00 02';
      phone.setCustomValidity('');
      backup.setCustomValidity('');
      byId('recipient-directions').value = 'Portail bleu du scénario de démonstration.';
      byId('delivery-item').value = 'Enveloppe fictive';
      if (!cash.disabled) cash.value = '1500';
      report('client-create-status', 'Exemple chargé.');
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      validatePhone(phone);
      validatePhone(backup);
      if (!form.reportValidity()) return;
      const payment = buttons.querySelector('[aria-pressed="true"]').dataset.payment;
      const amount = payment === 'cash' ? Number(cash.value) : Number(byId('estimated-total').dataset.amount);
      submit.disabled = true;
      report('client-create-status', 'Préparation de votre livraison…');
      try {
        const result = await api.create({
          item: byId('delivery-item').value.trim(),
          pickup: byId('delivery-pickup').value.trim(),
          recipient: {
            name: byId('recipient-name').value.trim(),
            phone: phone.value.trim(),
            backupPhone: backup.value.trim(),
            address: byId('delivery-destination').value.trim(),
            directions: byId('recipient-directions').value.trim()
          },
          risk: risk.value,
          payment,
          amount
        });
        const delivery = result.delivery ?? result;
        if (!delivery.reference) throw new Error('La référence de la livraison est indisponible.');
        location.href = route(submit.dataset.trackingUrl, 'ref', delivery.reference);
      } catch (error) {
        report('client-create-status', errorMessage(error));
        submit.disabled = false;
      }
    });
    submit.disabled = false;
  }

  function bindCourierContact() {
    const button = main.querySelector('[data-client-contact]');
    if (!button) return;
    let feedback;
    button.addEventListener('click', () => {
      if (!feedback) {
        feedback = text('p', 'Contact simulé. Aucun appel n’est lancé.');
        feedback.className = 'font-body text-body-md text-light-on-surface-variant';
        feedback.setAttribute('role', 'status');
        button.closest('article').after(feedback);
      }
    });
  }

  function showActive(delivery) {
    const card = byId('client-active-order');
    if (!card) return;
    card.hidden = !delivery;
    if (!delivery) return;
    report('client-active-status', parcelLabel(delivery));
    report('client-active-ref', 'Course #' + delivery.reference);
    report('client-active-drop', delivery.recipient?.address ? 'Vers ' + delivery.recipient.address : delivery.item);
    byId('client-active-link').href = route(main.dataset.trackingUrl, 'ref', delivery.reference);
  }

  function orderCard(delivery) {
    const card = byId('client-order-template').content.firstElementChild.cloneNode(true);
    const destination = delivery.recipient?.address || '—';
    card.href = route(main.dataset.trackingUrl, 'ref', delivery.reference);
    card.querySelector('[data-order-title]').textContent = destination;
    card.querySelector('[data-order-amount]').textContent = money(delivery.amount);
    card.querySelector('[data-order-context]').textContent = '#' + delivery.reference;
    const badge = card.querySelector('[data-order-status]');
    badge.textContent = parcelLabel(delivery);
    if (delivery.status.parcel === 'handed_over' && delivery.status.validation === 'confirmed') {
      badge.classList.remove('bg-light-primary-container', 'text-light-on-primary-container');
      badge.classList.add('bg-light-surface-container', 'text-light-on-surface', 'border', 'border-success/40');
    }
    return card;
  }

  async function renderList() {
    if (!api) {
      showActive(null);
      report('client-list-status', serviceHelp);
      return;
    }
    try {
      const result = await api.list('client');
      const deliveries = result.deliveries ?? result;
      const isActive = (delivery) => ['waiting', 'collected', 'in_transit'].includes(delivery.status.parcel);
      const partner = main.dataset.clientLayout === 'partner';
      const active = partner ? null : deliveries.find(isActive);
      const items = partner
        ? [...deliveries.filter(isActive), ...deliveries.filter(delivery => !isActive(delivery))]
        : deliveries.filter(delivery => delivery !== active);
      showActive(active);
      const toggle = byId('client-list-toggle');
      const display = byId('client-list');
      const previewLimit = 2;
      function displayItems(expanded) {
        display.replaceChildren(...(expanded ? items : items.slice(0, previewLimit)).map(orderCard));
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? 'Voir moins' : 'Tout voir';
      }
      displayItems(false);
      toggle.hidden = items.length <= previewLimit;
      toggle.addEventListener('click', () => displayItems(toggle.getAttribute('aria-expanded') !== 'true'));
      if (active && !items.length) byId('historique').hidden = true;
      report('client-list-status', items.length ? '' : 'Aucune livraison à afficher.');
    } catch (error) {
      showActive(null);
      report('client-list-status', errorMessage(error));
    }
  }

  async function showPickup(delivery, access) {
    const qr = byId('client-pickup-qr');
    const visible = delivery.status.parcel === 'waiting' && Boolean(access.pickupQr);
    const field = byId('client-pickup-token');
    byId('client-pickup-details').hidden = !visible;
    qr.hidden = !visible;
    byId('client-pickup-field').hidden = !visible;
    byId('client-pickup-copy').hidden = !visible;
    field.value = visible ? access.pickupQr : '';
    if (visible) {
      qr.replaceChildren();
      try {
        await api.qr(qr, access.pickupQr);
      } catch {
        qr.hidden = true;
      }
      report('client-pickup-status', 'Ce jeton sert uniquement à tester la collecte de ' + delivery.reference + ' dans KIYA Pro.');
    } else {
      report('client-pickup-status', delivery.status.parcel === 'waiting'
        ? 'Le QR de prise en charge n’est pas encore disponible.'
        : 'Ce QR est réservé à la prise en charge et ne permet pas de confirmer la réception.');
    }
  }

  async function showAccess(delivery) {
    const access = await api.access(delivery.reference, 'client');
    const link = byId('client-guest-link');
    const preview = byId('client-guest-preview');
    const hasGuest = Boolean(access.guestToken);
    byId('client-copy').hidden = !hasGuest;
    byId('client-link-field').hidden = !hasGuest;
    preview.hidden = !hasGuest;
    if (hasGuest) {
      link.value = route(main.dataset.guestUrl, 'access', access.guestToken);
      preview.href = link.value;
      report('client-access-status', '');
    } else {
      report('client-access-status', 'L’accès destinataire est indisponible pour cette course.');
    }
    report('client-sms', 'SMS fictif KIYA Livraison · Un colis de démonstration vous est destiné. Référence ' + delivery.reference +
      '. Code de réception [code réservé au rôle destinataire]. Ouvrez le lien de démonstration KIYA Guest pour suivre le scénario.');
    await showPickup(delivery, access);
  }

  function showProgress(delivery) {
    const { parcel, validation } = delivery.status;
    const phase = progressNotes[parcel] ? parcel : 'waiting';
    const returned = phase === 'returned';
    const failed = phase === 'not_delivered';
    const stages = failed || returned
      ? [
        deliveryStages[0],
        ['not_delivered', 'Non remis'],
        ...(returned || delivery.returnNeeded ? [['returned', 'Retour']] : [])
      ]
      : deliveryStages;
    const active = stages.findIndex(([value]) => value === phase);
    byId('client-progress').replaceChildren(...stages.map(([, label], index) => {
      const step = text('li');
      const current = index === active;
      const complete = index < active;
      step.dataset.state = current ? 'current' : complete ? 'complete' : 'pending';
      if (current) step.setAttribute('aria-current', 'step');
      const marker = text('span', complete ? '✓' : String(index + 1));
      marker.className = 'client-progress__marker';
      marker.setAttribute('aria-hidden', 'true');
      step.append(marker, text('span', label));
      return step;
    }));
    let guidance = progressNotes[phase];
    if (failed && delivery.returnNeeded) guidance = 'Le colis n’a pas été remis. Le retour est prévu.';
    if (phase === 'handed_over' && validation === 'confirmed') guidance = 'Le destinataire a confirmé la réception.';
    if (phase === 'handed_over' && validation === 'disputed') guidance = 'La confirmation de réception est contestée.';
    report('client-track-step', parcelLabel(delivery));
    report('client-track-guidance', guidance);
    const lastEvent = delivery.history?.at(-1);
    const updated = formatUpdate(lastEvent?.time || lastEvent?.at || lastEvent?.timestamp || delivery.updatedAt);
    report('client-track-updated', updated ? 'Mise à jour · ' + updated : '');
  }

  function showTracking(delivery) {
    report('client-track-reference', 'Course #' + delivery.reference);
    showProgress(delivery);
    report('client-track-courier', delivery.courierName || 'Livreur à affecter');
    main.querySelector('[data-client-contact]').hidden = !delivery.courierName;
    report('client-track-summary', delivery.item || 'Colis');
    const statusFacts = Object.entries(cycleLabels).map(([key, label]) => fact(label, statusLabel(key, delivery.status[key])));
    byId('client-cycles').replaceChildren(
      fact('Adresse de collecte', delivery.pickup || '—'),
      fact('Adresse de remise', delivery.recipient?.address || '—'),
      ...statusFacts
    );
    const isCash = delivery.payment === 'cash';
    const payState = paymentLabels[delivery.paymentState] || paymentLabels.pending;
    report('client-pay-summary', (isCash ? 'Encaissement à la livraison' : 'Mobile Money') +
      ' · ' + money(delivery.amount) + ' · ' + payState);
    byId('client-pay').hidden = isCash || delivery.paymentState === 'verified';
    const events = {
      create: 'Commande créée', assign: 'Livreur affecté', start: 'Mission démarrée',
      identify: 'Colis identifié', pickup: 'Retrait confirmé', transit: 'Colis en cours de livraison',
      pay: 'Paiement simulé', cash: 'Encaissement enregistré', confirm: 'Réception confirmée',
      'receipt-qr': 'Réception confirmée par QR', 'receipt-code': 'Réception confirmée par code',
      dispute: 'Signalement enregistré', alternative: 'Preuve de remise ajoutée',
      failed: 'Tentative de livraison enregistrée', return: 'Retour enregistré',
      authorize: 'Autorisation de remise enregistrée', review: 'Dossier examiné par la supervision',
      reminder: 'Première relance envoyée (simulation)', retry: 'Deuxième relance envoyée (simulation)',
      'manual-reminder': 'Relance manuelle envoyée (simulation)', supervision: 'Dossier transmis à la supervision',
      'verify-payment': 'Encaissement vérifié', settle: 'Règlement enregistré',
      hold: 'Règlement suspendu', unhold: 'Suspension du règlement levée',
      'rejected-proof': 'Justificatif refusé', resend: 'Renvoi du code demandé', contact: 'Demande de contact enregistrée'
    };
    const history = (delivery.history || []).slice().reverse();
    const rows = history.map((entry) => {
      const label = typeof entry === 'string' ? entry : entry.label || entry.message || events[entry.action] || 'État mis à jour';
      const row = document.createElement('li');
      row.className = 'flex items-start justify-between gap-gutter-sm';
      const info = document.createElement('div');
      const title = text('p', label);
      title.className = 'font-label text-label-md text-light-on-surface';
      info.append(title);
      row.append(info);
      const when = entry.at || entry.time || entry.timestamp;
      const update = formatUpdate(when);
      if (update) {
        const time = text('time', update);
        time.dateTime = when;
        time.className = 'font-label text-label-sm text-light-on-surface tabular-nums shrink-0';
        row.append(time);
      }
      return row;
    });
    byId('client-history').replaceChildren(...(rows.length ? rows : [text('li', 'Aucune opération enregistrée.')]));
  }

  function initTracking() {
    if (!api) {
      report('client-track-status', serviceHelp);
      return;
    }
    bindCourierContact();
    const ref = api.reference();
    const refresh = byId('client-refresh');
    const pay = byId('client-pay');
    const copy = byId('client-copy');

    async function load() {
      refresh.disabled = true;
      try {
        const result = await api.get(ref, 'client');
        const delivery = result.delivery ?? result;
        showTracking(delivery);
        byId('client-track-content').hidden = false;
        report('client-track-status', '');
        try {
          await showAccess(delivery);
        } catch (error) {
          report('client-access-status', errorMessage(error));
        }
      } catch (error) {
        report('client-track-status', errorMessage(error));
      } finally {
        refresh.disabled = false;
      }
    }

    refresh.addEventListener('click', load);
    pay.addEventListener('click', async () => {
      pay.disabled = true;
      try {
        await api.act(ref, 'pay', {}, 'client');
        await load();
      } catch (error) {
        report('client-track-status', errorMessage(error));
      } finally {
        pay.disabled = false;
      }
    });
    copy.addEventListener('click', () => copyValue(
      byId('client-guest-link'), 'client-access-status', 'Lien temporaire de démonstration copié.'
    ));
    byId('client-pickup-copy').addEventListener('click', () => copyValue(
      byId('client-pickup-token'), 'client-pickup-status', 'Jeton d’enlèvement copié. Collez-le dans KIYA Pro.'
    ));
    load();
  }

  if (main.dataset.clientView === 'create') initCreate();
  else if (main.dataset.clientView === 'list') renderList();
  else if (main.dataset.clientView === 'tracking') initTracking();
})();
