(() => {
  const api = window.Kiya;
  const byId = (id) => document.getElementById(id);
  const form = byId('tracking-form');
  if (!form) return;
  const access = new URLSearchParams(location.search).get('access');
  const secure = byId('guest-secure');
  const guestStatus = byId('guest-status');
  const publicStatus = byId('tracking-status');
  const offline = 'La simulation KIYA est indisponible. Ouvrez la page depuis le dossier de présentation.';
  const label = (cycle, value) => value ? api.label(cycle, value) : 'En attente';
  const errorMessage = (error) => error && error.message && error.name !== 'TypeError' ? error.message : offline;

  function fact(labelText, value) {
    const line = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = labelText;
    detail.textContent = value;
    line.append(term, detail);
    return line;
  }

  function initPublicLookup() {
    const lookup = byId('guest-lookup-submit');
    const example = byId('tracking-example');
    const reference = byId('tracking-reference');
    const phone = byId('phone-check');
    if (!api) {
      publicStatus.textContent = offline;
      return;
    }

    async function findDelivery(event) {
      event.preventDefault();
      if (lookup.disabled) return;
      const ref = reference.value.trim();
      reference.setCustomValidity(ref ? '' : 'Saisissez la référence de votre livraison.');
      if (!form.reportValidity()) return;
      const resultNode = byId('tracking-result');
      resultNode.hidden = true;
      lookup.disabled = true;
      try {
        const result = await api.lookup(ref, phone.value);
        const delivery = result.delivery ?? result;
        const status = delivery.status ?? delivery;
        const heading = byId('result-heading');
        heading.textContent = delivery.reference;
        byId('guest-public-status').replaceChildren(
          fact('Colis', label('parcel', status.parcel)),
          fact('Validation', label('validation', status.validation))
        );
        publicStatus.textContent = '';
        resultNode.hidden = false;
        heading.focus();
      } catch (error) {
        publicStatus.textContent = errorMessage(error);
      } finally {
        lookup.disabled = false;
      }
    }

    reference.addEventListener('input', () => reference.setCustomValidity(''));
    form.addEventListener('submit', findDelivery);
    example.addEventListener('click', () => {
      reference.value = 'KY-00258';
      reference.setCustomValidity('');
      phone.value = '2581';
      form.requestSubmit();
    });
    lookup.disabled = false;
    example.hidden = false;
  }

  function initGuest() {
    document.body.dataset.guestMode = '';
    byId('guest-lookup').hidden = true;
    byId('guest-page-title').textContent = 'Espace destinataire';
    byId('guest-intro').textContent = 'Testez le suivi et la confirmation de réception avec votre lien temporaire de démonstration.';
    secure.hidden = false;
    const returnLink = byId('guest-lookup-return');
    if (!api) {
      returnLink.hidden = false;
      guestStatus.textContent = offline;
      return;
    }

    const showQr = byId('guest-show-qr');
    const qr = byId('guest-receipt-qr');
    const qrPanel = byId('guest-qr-panel');
    const qrToken = byId('guest-receipt-token');
    const confirm = byId('guest-confirm-form');
    const issue = byId('guest-issue-form');
    const contact = byId('guest-contact');
    const resend = byId('guest-resend');
    const refresh = byId('guest-refresh');
    let receiptQr = '';
    let busy = false;

    function showDelivery(state) {
      const {delivery, code, receiptQr: newQr, contact: authorized} = state;
      const status = delivery.status;
      const confirmed = status.validation === 'confirmed';
      const disputed = status.validation === 'disputed';
      const receivable = status.parcel === 'in_transit' || status.parcel === 'handed_over';
      const hasProof = Boolean(code || newQr);
      byId('guest-reference').textContent = delivery.reference;
      byId('guest-delivery-status').replaceChildren(
        fact('Colis', label('parcel', status.parcel)),
        fact('Validation', label('validation', status.validation))
      );
      byId('guest-destination').textContent = delivery.recipient?.address || '';
      byId('guest-confirm').hidden = !receivable || confirmed || disputed;
      byId('guest-receipt').hidden = !hasProof || confirmed || disputed;
      if (!hasProof || confirmed || disputed || receiptQr !== newQr) {
        qrPanel.hidden = true;
        qr.replaceChildren();
        showQr.setAttribute('aria-expanded', 'false');
        showQr.textContent = 'Afficher mon QR de remise';
      }
      receiptQr = confirmed || disputed ? '' : (newQr || '');
      qrToken.value = receiptQr;
      showQr.hidden = !receiptQr;
      resend.hidden = !code;
      byId('guest-code').textContent = code && !confirmed && !disputed ? String(code).replace(/^(\d{3})(\d{3})$/, '$1 $2') : '';
      contact.hidden = !authorized?.available;
      byId('guest-contact-note').textContent = authorized?.available
        ? 'Demande disponible dans ce scénario. Aucun appel ni message réel.'
        : 'La demande de contact est simulée pendant une mission active.';
      byId('guest-content').hidden = false;
    }

    async function act(action, body, success) {
      if (busy) return;
      busy = true;
      guestStatus.textContent = 'Mise à jour…';
      try {
        const state = await api.guest(access, action, body);
        showDelivery(state);
        returnLink.hidden = true;
        guestStatus.textContent = success;
        return true;
      } catch (error) {
        if (byId('guest-content').hidden) returnLink.hidden = false;
        guestStatus.textContent = errorMessage(error);
        return false;
      } finally {
        busy = false;
      }
    }

    confirm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!confirm.reportValidity()) return;
      if (await act('confirm', {received:byId('guest-received').checked}, 'Votre confirmation a été enregistrée.')) {
        byId('guest-delivery-title').focus();
      }
    });
    issue.addEventListener('submit', async (event) => {
      event.preventDefault();
      const field = byId('guest-issue');
      const reason = field.value.trim();
      field.setCustomValidity(reason.length < 3 ? 'Décrivez le problème en quelques mots.' : '');
      if (!issue.reportValidity()) return;
      if (await act('dispute', {reason}, 'Votre signalement a été enregistré.')) issue.reset();
    });
    byId('guest-issue').addEventListener('input', () => byId('guest-issue').setCustomValidity(''));
    contact.addEventListener('click', () => act('contact', {}, 'Demande de contact simulée. Aucun appel n’a été lancé.'));
    resend.addEventListener('click', () => act('resend', {}, 'Renvoi simulé. Le code figure dans cette page.'));
    refresh.addEventListener('click', () => act('view', {}, 'Le statut a été actualisé.'));
    showQr.addEventListener('click', async () => {
      if (!receiptQr) return;
      if (!qrPanel.hidden) {
        qrPanel.hidden = true;
        showQr.setAttribute('aria-expanded', 'false');
        showQr.textContent = 'Afficher mon QR de remise';
        return;
      }
      qrPanel.hidden = false;
      try {
        qr.replaceChildren();
        await api.qr(qr, receiptQr);
      } catch {
        guestStatus.textContent = 'Le visuel QR est indisponible. Le jeton peut toujours être copié pour la simulation.';
      }
      showQr.setAttribute('aria-expanded', 'true');
      showQr.textContent = 'Masquer mon QR de remise';
    });
    byId('guest-copy-qr').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(qrToken.value);
        guestStatus.textContent = 'Jeton de réception copié. Collez-le dans KIYA Pro.';
      } catch {
        qrToken.focus();
        qrToken.select();
        guestStatus.textContent = 'Le jeton est sélectionné. Utilisez la commande Copier de votre appareil.';
      }
    });
    act('view', {}, '');
  }

  if (access) initGuest();
  else initPublicLookup();
})();
