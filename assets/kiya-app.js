/* KIYA — aides communes aux écrans (statuts, montants, dates, rendu).
   Dépend de kiya-ds.js (KiyaDS) ; les données viennent de kiya-flow.js (window.Kiya). */
(() => {
  'use strict';

  const amountFormat = new Intl.NumberFormat('fr-FR');
  const timeFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' });
  const dateTimeFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' });
  const dayFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Africa/Porto-Novo' });
  const SERVICE_HELP = 'La simulation KIYA est indisponible. Ouvrez la page depuis le dossier de présentation.';

  const money = (value) => amountFormat.format(Number(value) || 0) + ' FCFA';
  const valid = (value) => value && Number.isFinite(Date.parse(value));
  const time = (value) => valid(value) ? timeFormat.format(new Date(value)) : '';
  const dateTime = (value) => valid(value) ? dateTimeFormat.format(new Date(value)) : '';
  const day = (value) => {
    if (!valid(value)) return '';
    const d = new Date(value);
    const today = dayFormat.format(new Date());
    return dayFormat.format(d) === today ? 'Aujourd’hui' : dayFormat.format(d);
  };

  function route(base, name, value) {
    const url = new URL(base, location.href);
    url.searchParams.set(name, value);
    return url.href;
  }

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, val] of Object.entries(attrs || {})) {
      if (val === null || val === undefined || val === false) continue;
      if (key === 'class') node.className = val;
      else if (key === 'text') node.textContent = val;
      else if (key === 'icon') node.appendChild(KiyaDS.icon(val, attrs.iconClass));
      else if (key === 'iconClass') continue;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), val);
      else node.setAttribute(key, val === true ? '' : val);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  /* Statut d'un colis → badge (couleur + icône + libellé) */
  function parcelState(delivery) {
    const { parcel, validation } = delivery.status || {};
    if (parcel === 'handed_over') {
      if (validation === 'confirmed') return { kind: 'done', icon: 'circle-check', label: 'Livraison terminée', short: 'Livrée' };
      if (validation === 'disputed') return { kind: 'error', icon: 'circle-alert', label: 'Réception contestée', short: 'Contestée' };
      if (validation === 'review') return { kind: 'pending', icon: 'shield-check', label: 'Remise à vérifier', short: 'À vérifier' };
      return { kind: 'accepted', icon: 'package-check', label: 'Remise déclarée', short: 'Remise' };
    }
    switch (parcel) {
      case 'collected': return { kind: 'transit', icon: 'package-check', label: 'Colis récupéré', short: 'Récupéré' };
      case 'in_transit': return { kind: 'transit', live: true, label: 'En cours de livraison', short: 'En route' };
      case 'not_delivered': return { kind: 'error', icon: 'circle-x', label: 'Non remis', short: 'Non remis' };
      case 'returned': return { kind: 'offline', icon: 'history', label: 'Retourné à l’expéditeur', short: 'Retourné' };
      default:
        return delivery.courierName
          ? { kind: 'accepted', icon: 'check', label: 'Livreur affecté', short: 'Acceptée' }
          : { kind: 'pending', icon: 'clock', label: 'En attente', short: 'En attente' };
    }
  }

  function badge(state, short) {
    const b = el('span', { class: 'k-badge k-badge--' + state.kind + (state.live ? ' k-badge--live' : '') });
    if (state.live) b.append(el('span', { class: 'k-badge__dot' }));
    else if (state.icon) b.append(KiyaDS.icon(state.icon));
    b.append(short ? state.short : state.label);
    return b;
  }

  /* Avancement de l'itinéraire pour la carte (0 → 1) */
  function progress(delivery) {
    const p = delivery.status?.parcel;
    return { waiting: 0, collected: .12, in_transit: .58, handed_over: 1, not_delivered: .3, returned: 0 }[p] ?? 0;
  }

  const initials = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  const EVENTS = {
    create: 'Commande créée', assign: 'Livreur affecté', start: 'Mission démarrée',
    identify: 'Colis identifié', pickup: 'Retrait confirmé par QR', transit: 'Colis en cours de livraison',
    pay: 'Paiement Mobile Money validé', cash: 'Encaissement enregistré', confirm: 'Réception confirmée',
    'receipt-qr': 'Remise confirmée par QR', 'receipt-code': 'Remise confirmée par code',
    dispute: 'Signalement enregistré', alternative: 'Preuve de remise ajoutée',
    failed: 'Tentative de livraison enregistrée', return: 'Retour enregistré',
    authorize: 'Autorisation de remise enregistrée', review: 'Dossier examiné par la supervision',
    reminder: 'Première relance envoyée (simulation)', retry: 'Deuxième relance envoyée (simulation)',
    'manual-reminder': 'Relance manuelle envoyée (simulation)', supervision: 'Dossier transmis à la supervision',
    'verify-payment': 'Encaissement vérifié', settle: 'Règlement enregistré',
    hold: 'Règlement suspendu', unhold: 'Suspension du règlement levée',
    'rejected-proof': 'Justificatif refusé', resend: 'Renvoi du code demandé', contact: 'Demande de contact enregistrée'
  };
  const ROLES = { client: 'Expéditeur', pro: 'Livreur', control: 'KIYA Control', guest: 'Destinataire', system: 'Système' };
  const eventLabel = (entry) => typeof entry === 'string' ? entry : entry.label || entry.message || EVENTS[entry.action] || 'État mis à jour';

  /* Chronologie (.k-timeline) à partir de l'historique, du plus récent au plus ancien */
  function historyList(history, opts = {}) {
    const rows = (history || []).slice().reverse();
    if (!rows.length) return [el('li', { class: 'k-body-sm k-muted', text: 'Aucune opération enregistrée.' })];
    return rows.map((entry, i) => el('li', { class: 'k-tl ' + (i === 0 ? 'is-current' : 'is-done') },
      el('span', { class: 'k-tl__mark' }, KiyaDS.icon('check')),
      el('span', { class: 'k-tl__title', text: eventLabel(entry) }),
      el('time', { class: 'k-tl__time', datetime: entry.time || entry.at || '', text: time(entry.time || entry.at) }),
      opts.roles && entry.role ? el('span', { class: 'k-tl__sub', text: (ROLES[entry.role] || entry.role) + (entry.note ? ' · ' + entry.note : '') }) : null
    ));
  }

  function errorMessage(error) {
    return error && error.message && error.name !== 'TypeError' ? error.message : SERVICE_HELP;
  }

  function say(target, message, isError) {
    const node = typeof target === 'string' ? document.getElementById(target) : target;
    if (!node) return;
    node.textContent = message || '';
    node.classList.toggle('k-status-line--error', Boolean(isError));
  }

  async function copy(field, success) {
    try {
      await navigator.clipboard.writeText(field.value);
      KiyaDS.toast(success, { type: 'success' });
    } catch {
      field.focus();
      field.select();
      KiyaDS.toast('Valeur sélectionnée. Utilisez Copier sur votre appareil.');
    }
  }

  /* Liens d'écrans prévus en phase 3 */
  document.addEventListener('click', (e) => {
    const soon = e.target.closest('[data-k-soon]');
    if (!soon) return;
    e.preventDefault();
    KiyaDS.toast((soon.getAttribute('data-k-soon') || 'Cet écran') + ' n’est pas inclus dans cette maquette.');
  });

  /* Ligne d'ouverture d'un panneau : [data-mirror="id"] reste masquée tant que le contenu ciblé l'est */
  function mirrorHidden() {
    document.querySelectorAll('[data-mirror]').forEach((row) => {
      const target = document.getElementById(row.dataset.mirror);
      if (!target) return;
      const sync = () => { row.hidden = target.hidden; };
      sync();
      new MutationObserver(sync).observe(target, { attributes: true, attributeFilter: ['hidden'] });
    });
    /* Titre de panneau qui reprend la référence de la course : [data-ref-from="id"] */
    document.querySelectorAll('[data-ref-from]').forEach((n) => {
      const src = document.getElementById(n.dataset.refFrom);
      if (!src) return;
      const sync = () => { const m = src.textContent.match(/[A-Z]{2}-\d+/); n.textContent = m ? ' · ' + m[0] : ''; };
      sync();
      new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mirrorHidden); else mirrorHidden();

  window.KiyaApp = {
    SERVICE_HELP, money, time, dateTime, day, route, el, parcelState, badge, progress, initials,
    eventLabel, historyList, errorMessage, say, copy, EVENTS, ROLES
  };
})();
