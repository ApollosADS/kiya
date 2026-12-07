/* KIYA Guest — suivi public et espace destinataire (lien temporaire).
   Reprend la logique de kiya-guest.js avec les composants v2. */
(() => {
  'use strict';
  const api = window.Kiya;
  const A = window.KiyaApp;
  const $ = (id) => document.getElementById(id);
  const form = $('tracking-form');
  if (!form) return;
  const access = new URLSearchParams(location.search).get('access');
  const offline = 'La simulation KIYA est indisponible. Ouvrez la page depuis le dossier de présentation.';
  const errorMessage = (error) => error && error.message && error.name !== 'TypeError' ? error.message : offline;

  const STEPS = [['waiting', 'Préparé'], ['collected', 'Collecté'], ['in_transit', 'En route'], ['handed_over', 'Remis']];
  const GUIDANCE = {
    waiting: 'Le colis attend son enlèvement par le livreur.',
    collected: 'Le livreur a récupéré le colis.',
    in_transit: 'Le livreur est en route vers vous.',
    handed_over: 'Le colis a été remis.',
    not_delivered: 'La remise n’a pas pu avoir lieu. KIYA vous recontacte.',
    returned: 'Le colis a été retourné à l’expéditeur.'
  };

  function guidance(delivery) {
    const s = delivery.status || {};
    if (s.validation === 'confirmed') return 'Livraison terminée. Merci d’avoir utilisé KIYA.';
    if (s.validation === 'disputed') return 'Votre signalement est en cours de traitement par KIYA.';
    if (s.parcel === 'handed_over') return 'Remise déclarée par le livreur. Confirmez la réception si vous avez le colis.';
    return GUIDANCE[s.parcel] || 'État de la livraison mis à jour.';
  }

  function steps(list, delivery) {
    const parcel = delivery.status?.parcel;
    const index = STEPS.findIndex(([key]) => key === parcel);
    const current = index < 0 ? (parcel === 'not_delivered' ? 2 : 0) : index;
    list.replaceChildren(...STEPS.map(([, label], i) => {
      const li = document.createElement('li');
      li.className = 'k-step' + (i < current || (i === current && parcel === 'handed_over') ? ' is-done' : i === current ? ' is-current' : '');
      if (i === current) li.setAttribute('aria-current', 'step');
      const span = document.createElement('span');
      span.textContent = label;
      li.append(span);
      return li;
    }));
  }

  /* ---------- Suivi public ---------- */
  function initPublicLookup() {
    const lookup = $('guest-lookup-submit');
    const example = $('tracking-example');
    const reference = $('tracking-reference');
    const phone = $('phone-check');
    const status = $('tracking-status');
    if (!api) { status.textContent = offline; return; }

    async function findDelivery(event) {
      event.preventDefault();
      if (lookup.getAttribute('aria-busy') === 'true') return;
      const ref = reference.value.trim().toUpperCase();
      reference.setCustomValidity(ref ? '' : 'Saisissez la référence de votre livraison.');
      phone.setCustomValidity(/^\d{4}$/.test(phone.value.trim()) ? '' : 'Saisissez les 4 derniers chiffres.');
      if (!form.reportValidity()) return;
      const result = $('tracking-result');
      result.hidden = true;
      status.textContent = '';
      lookup.setAttribute('aria-busy', 'true');
      try {
        const found = await api.lookup(ref, phone.value.trim());
        const delivery = found.delivery ?? found;
        if (!delivery.status) delivery.status = found.status ?? {};
        $('result-heading').textContent = delivery.reference || ref;
        $('result-badge').replaceChildren(A.badge(A.parcelState(delivery), true));
        steps($('result-steps'), delivery);
        $('result-guidance').textContent = guidance(delivery);
        result.hidden = false;
        $('result-heading').focus();
      } catch (error) {
        status.textContent = errorMessage(error);
      } finally {
        lookup.removeAttribute('aria-busy');
      }
    }

    reference.addEventListener('input', () => reference.setCustomValidity(''));
    phone.addEventListener('input', () => phone.setCustomValidity(''));
    form.addEventListener('submit', findDelivery);
    example.addEventListener('click', () => {
      reference.value = 'KY-00258';
      phone.value = '2581';
      reference.setCustomValidity('');
      phone.setCustomValidity('');
      form.requestSubmit();
    });
    lookup.disabled = false;
    example.hidden = false;
  }

  /* ---------- Espace destinataire ---------- */
  function initGuest() {
    $('guest-lookup').hidden = true;
    $('guest-eyebrow').textContent = 'Espace destinataire · lien temporaire';
    $('guest-page-title').textContent = 'Votre colis arrive';
    $('guest-intro').textContent = 'Suivez la livraison, présentez votre code à la remise et confirmez la réception.';
    $('guest-secure').hidden = false;
    const status = $('guest-status');
    const returnLink = $('guest-lookup-return');
    const loading = $('guest-loading');
    if (!api) {
      loading.hidden = true;
      returnLink.hidden = false;
      A.say('guest-status', offline, true);
      return;
    }

    const showQr = $('guest-show-qr');
    const qr = $('guest-receipt-qr');
    const qrPanel = $('guest-qr-panel');
    const qrToken = $('guest-receipt-token');
    const confirm = $('guest-confirm-form');
    const issue = $('guest-issue-form');
    const contact = $('guest-contact');
    const resend = $('guest-resend');
    const refresh = $('guest-refresh');
    const map = $('guest-map');
    let receiptQr = '';
    let busy = false;

    function setQrOpen(open) {
      qrPanel.hidden = !open;
      showQr.setAttribute('aria-expanded', String(open));
      showQr.querySelector('span').textContent = open ? 'Masquer mon QR' : 'Afficher mon QR';
    }

    function showDelivery(state) {
      const { delivery, code, receiptQr: newQr, contact: authorized } = state;
      const s = delivery.status;
      const confirmed = s.validation === 'confirmed';
      const disputed = s.validation === 'disputed';
      const receivable = s.parcel === 'in_transit' || s.parcel === 'handed_over';
      const hasProof = Boolean(code || newQr);
      $('guest-reference').textContent = 'Réf. ' + delivery.reference + (delivery.item ? ' · ' + delivery.item : '');
      $('guest-badge').replaceChildren(A.badge(A.parcelState(delivery), true));
      steps($('guest-steps'), delivery);
      $('guest-guidance').textContent = guidance(delivery);
      $('guest-destination').textContent = delivery.recipient?.address || '';

      map.setAttribute('data-k-progress', String(A.progress(delivery)));
      map.querySelector(':scope > .k-map__svg')?.remove();
      KiyaDS.drawMap(map);
      map.querySelector('.k-courier-dot').hidden = !['collected', 'in_transit'].includes(s.parcel);

      $('guest-confirm').hidden = !receivable || confirmed || disputed;
      $('guest-receipt').hidden = !hasProof || confirmed || disputed;
      if (!hasProof || confirmed || disputed || receiptQr !== newQr) { setQrOpen(false); qr.replaceChildren(); }
      receiptQr = confirmed || disputed ? '' : (newQr || '');
      qrToken.value = receiptQr;
      showQr.hidden = !receiptQr;
      resend.hidden = !code;
      $('guest-code').textContent = code && !confirmed && !disputed ? String(code).replace(/^(\d{3})(\d{3})$/, '$1 $2') : '';
      contact.hidden = !authorized?.available;
      $('guest-contact-note').textContent = authorized?.available
        ? 'Un conseiller KIYA peut vous rappeler. Demande simulée, aucun appel réel.'
        : 'Le rappel est proposé pendant une livraison en cours.';
      loading.hidden = true;
      refresh.hidden = false;
      $('guest-content').hidden = false;
    }

    async function act(action, body, success) {
      if (busy) return false;
      busy = true;
      refresh.setAttribute('aria-busy', 'true');
      try {
        const state = await api.guest(access, action, body);
        showDelivery(state);
        returnLink.hidden = true;
        status.textContent = '';
        if (success) KiyaDS.toast(success, { type: 'success' });
        return true;
      } catch (error) {
        loading.hidden = true;
        if ($('guest-content').hidden) returnLink.hidden = false;
        A.say('guest-status', errorMessage(error), true);
        return false;
      } finally {
        busy = false;
        refresh.removeAttribute('aria-busy');
      }
    }

    confirm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!confirm.reportValidity()) return;
      if (await act('confirm', { received: $('guest-received').checked }, 'Votre confirmation a été enregistrée.')) $('guest-delivery-title').focus();
    });
    issue.addEventListener('submit', async (event) => {
      event.preventDefault();
      const field = $('guest-issue');
      const reason = field.value.trim();
      field.setCustomValidity(reason.length < 3 ? 'Décrivez le problème en quelques mots.' : '');
      if (!issue.reportValidity()) return;
      if (await act('dispute', { reason }, 'Votre signalement a été enregistré.')) issue.reset();
    });
    $('guest-issue').addEventListener('input', () => $('guest-issue').setCustomValidity(''));
    contact.addEventListener('click', () => act('contact', {}, 'Demande de rappel simulée. Aucun appel n’a été lancé.'));
    resend.addEventListener('click', () => act('resend', {}, 'Renvoi simulé. Le code reste affiché sur cette page.'));
    refresh.addEventListener('click', () => act('view', {}, 'Statut actualisé.'));
    showQr.addEventListener('click', async () => {
      if (!receiptQr) return;
      if (!qrPanel.hidden) { setQrOpen(false); return; }
      setQrOpen(true);
      try {
        qr.replaceChildren();
        await api.qr(qr, receiptQr);
      } catch {
        KiyaDS.toast('Le visuel QR est indisponible. Le jeton peut toujours être copié.', { type: 'error' });
      }
    });
    $('guest-copy-qr').addEventListener('click', () => A.copy(qrToken, 'Jeton copié. Collez-le dans KIYA Pro.'));
    act('view', {}, '');
  }

  if (access) initGuest();
  else initPublicLookup();
})();
