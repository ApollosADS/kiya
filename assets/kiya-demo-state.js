/* Etat local des parcours fictifs KIYA. Aucun envoi de données. */
(() => {
  'use strict';

  const storageKey = 'kiya-maquette-livraison-v1';
  const settingsDefaults = {
    normalSeconds: 60, alternativeSeconds: 120, releaseSeconds: 180,
    reminderMinutes: 30, retryMinutes: 120, supervisionMinutes: 1440
  };
  const active = new Set(['assigned', 'on_mission']);
  const roles = new Set(['client', 'pro', 'control']);
  const queuedActions = new Set(['start', 'identify', 'pickup', 'transit', 'receipt-qr', 'receipt-code', 'alternative', 'failed', 'return', 'cash']);
  const trim = (value, max = 220) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const copy = value => JSON.parse(JSON.stringify(value));
  const digits = value => trim(value, 30).replace(/\D/g, '');
  const iso = value => new Date(value).toISOString();
  let memory;

  function requireRule(condition, message) {
    if (!condition) throw new Error(message);
  }

  function randomId(length = 12) {
    return Array.from(crypto.getRandomValues(new Uint8Array(length)), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function stamp(state) { return iso(Date.now() + state.offset); }
  function log(state, delivery, action, role, note = '') {
    const time = stamp(state);
    delivery.updatedAt = time;
    delivery.history.push({action, role, time, note});
  }

  function deliveryFrom(state, reference, input, demo = false) {
    const person = input.recipient || {};
    const risk = input.risk || 'standard';
    const payment = input.payment || 'prepaid';
    const amount = Number(input.amount || 0);
    requireRule(trim(person.name) && trim(person.address) && trim(input.pickup), 'Indiquez le destinataire et les deux adresses.');
    requireRule(/^\d{8,15}$/.test(digits(person.phone)), 'Saisissez un numéro de démonstration valide.');
    requireRule(!trim(person.backupPhone) || /^\d{8,15}$/.test(digits(person.backupPhone)), 'Vérifiez le numéro secondaire.');
    requireRule(['standard','intermediate','high','financial'].includes(risk), 'Choisissez un niveau de risque.');
    requireRule(['prepaid','cash'].includes(payment) && Number.isSafeInteger(amount) && amount >= (payment === 'cash' ? 1 : 0),
      'Indiquez un mode de paiement et un montant valides.');
    const createdAt = stamp(state);
    return {
      reference, item: trim(input.item, 100) || 'Colis', pickup: trim(input.pickup),
      recipient: {name: trim(person.name, 100), phone: trim(person.phone, 30), address: trim(person.address),
        directions: trim(person.directions, 300), backupPhone: trim(person.backupPhone, 30)},
      risk, payment, amount, paymentState: payment === 'prepaid' && (demo || !amount) ? 'verified' : 'pending',
      status: {parcel: 'waiting', validation: 'pending', courier: demo ? 'assigned' : 'available', finance: 'pending'},
      courierName: demo ? state.courier.name : null, authorized: false,
      incident: null, createdAt, updatedAt: createdAt, handedOverAt: null,
      proofs: [], history: [], reminders: [], access: {
        guestToken: demo ? 'kiya-demo-00258' : randomId(),
        expiresAt: Date.parse(createdAt) + 7 * 86400000,
        pickupQr: 'KIYA:PICKUP:' + reference + ':' + randomId(5),
        identificationQr: 'KIYA:ID:' + reference + ':' + randomId(5),
        receiptQr: 'KIYA:RECEIPT:' + reference + ':' + randomId(5),
        code: demo ? '482619' : String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0'),
        pickupUsed: false, receiptUsed: false, failures: 0, blockedUntil: 0
      }
    };
  }

  function seed() {
    const state = {offset: 0, next: 259, offline: false, queue: [], deliveries: {},
      settings: {...settingsDefaults}, courier: {name: 'Moussa Kora', state: 'assigned'}};
    const first = deliveryFrom(state, 'KY-00258', {
      item:'Colis de démonstration', pickup:'Point A · Cotonou', amount:1500,
      recipient:{name:'Aïcha Démo', phone:'0000002581', address:'Point B · Cotonou', directions:'Portail bleu (exemple fictif)'}
    }, true);
    log(state, first, 'create', 'client');
    log(state, first, 'assign', 'control');
    state.deliveries[first.reference] = first;
    return state;
  }

  function load() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw);
    } catch { /* navigateur sans stockage local */ }
    return memory || seed();
  }

  function save(state) {
    memory = state;
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch { /* la page peut continuer la simulation en mémoire */ }
  }

  function get(state, ref) {
    const delivery = state.deliveries[trim(ref, 25).toUpperCase()];
    requireRule(delivery && delivery.reference, 'Référence de livraison introuvable.');
    return delivery;
  }

  function view(delivery, role) {
    const output = copy(delivery);
    if (role === 'guest') return {
      reference: output.reference, item: output.item,
      status: {parcel: output.status.parcel, validation: output.status.validation},
      updatedAt: output.updatedAt, handedOverAt: output.handedOverAt
    };
    delete output.access;
    if (role === 'control') output.identificationQr = delivery.access.identificationQr;
    else delete output.manualHold;
    for (const evidence of output.proofs) {
      if (role === 'client') {
        delete evidence.gps;
        delete evidence.thirdParty;
        delete evidence.note;
      }
    }
    return output;
  }

  function finance(delivery) {
    const status = delivery.status;
    if (status.finance === 'settled') return;
    if (delivery.manualHold || ['review','disputed'].includes(status.validation)
        || ['not_delivered','returned'].includes(status.parcel)
        || status.parcel === 'handed_over' && delivery.paymentState !== 'verified') {
      status.finance = 'held';
    } else if (status.parcel === 'handed_over' && status.validation === 'confirmed') {
      status.finance = 'eligible';
    } else status.finance = 'pending';
  }

  function release(state, delivery) {
    if (!active.has(delivery.status.courier)) return;
    delivery.status.courier = 'available';
    state.courier.state = 'available';
  }

  function handover(state, delivery, validation) {
    delivery.status.parcel = 'handed_over';
    delivery.status.validation = validation;
    delivery.handedOverAt ||= stamp(state);
    release(state, delivery);
  }

  function checkReceipt(delivery, body) {
    requireRule(['in_transit','handed_over'].includes(delivery.status.parcel),
      'La course doit être en transit ou déjà remise.');
    requireRule(!['confirmed','disputed'].includes(delivery.status.validation),
      'La course est déjà confirmée ou contestée.');
    requireRule(body.received === true, 'Confirmez la remise effective du colis.');
  }

  function checkToken(state, delivery, key, value) {
    const access = delivery.access;
    const used = key === 'pickupQr' ? 'pickupUsed' : 'receiptUsed';
    const time = Date.parse(stamp(state));
    requireRule(time < access.expiresAt, 'Ce justificatif a expiré dans la maquette.');
    requireRule(!access[used], 'Ce justificatif a déjà été utilisé.');
    requireRule(time >= access.blockedUntil, 'Trop de tentatives. Utilisez une autre méthode ou avancez l’horloge de 15 minutes.');
    if (access.blockedUntil) {
      access.blockedUntil = 0;
      access.failures = 0;
    }
    let normalized = trim(value);
    if (key === 'code') normalized = normalized.replace(/\s/g, '');
    if (normalized !== access[key]) {
      access.failures++;
      if (access.failures >= 5) access.blockedUntil = time + 900000;
      log(state, delivery, 'rejected-proof', 'pro', 'Justificatif non valide pour cette étape.');
      throw new Error('Justificatif invalide. Vérifiez le type de QR, la référence ou le code.');
    }
    access.failures = 0;
    access[used] = true;
  }

  function evidence(state, method, body = {}) {
    // Les aperçus visuels ne sont pas conservés par la maquette.
    const gps = body.gps && Number.isFinite(body.gps.latitude) && Number.isFinite(body.gps.longitude)
      ? {latitude: body.gps.latitude, longitude: body.gps.longitude} : null;
    return {method, time: stamp(state), note: trim(body.note, 500), gps,
      hasSignature: Boolean(body.signature), hasPhoto: Boolean(body.photo && body.photoConsent),
      photoConsent: body.photoConsent === true, thirdParty: trim(body.thirdParty, 100) || null};
  }

  function alternative(delivery, proof, body) {
    requireRule(['signature','photo','independent','exception'].includes(proof.method), 'Choisissez une preuve alternative.');
    if (proof.thirdParty) requireRule(body.thirdPartyAuthorized === true, 'La remise au tiers doit être autorisée.');
    if (proof.method === 'signature') requireRule(proof.hasSignature, 'Ajoutez une signature de démonstration.');
    if (proof.method === 'photo') requireRule(proof.hasPhoto, 'Ajoutez une photo de démonstration avec consentement.');
    if (['independent','exception'].includes(proof.method)) requireRule(proof.note, 'Précisez la vérification ou l’exception.');
    if (delivery.authorized) return;
    requireRule(!['high','financial'].includes(delivery.risk) && delivery.payment !== 'cash',
      'Un QR, un code ou une autorisation de KIYA Control est requis. Si la remise est impossible, déclarez une tentative.');
    if (delivery.risk === 'intermediate') requireRule(proof.hasSignature && (proof.hasPhoto || proof.gps),
      'Associez une signature à la photo consentie ou au repère GPS simulé.');
  }

  function incident(state, delivery, reason, note) {
    delivery.incident = {reason, note, time: stamp(state)};
  }

  function returned(delivery) {
    requireRule(delivery.status.parcel === 'not_delivered' && delivery.returnNeeded, 'Ce colis ne fait pas l’objet d’un retour.');
    delivery.status.parcel = 'returned';
  }

  function isMission(delivery) {
    requireRule(delivery.status.courier === 'on_mission', 'Démarrez la mission avant cette action.');
  }

  function proAction(state, delivery, action, body, provisional) {
    const status = delivery.status;
    switch (action) {
      case 'start':
        requireRule(status.courier === 'assigned', 'La mission doit d’abord être affectée.');
        state.courier.state = status.courier = 'on_mission';
        break;
      case 'identify':
        requireRule(active.has(status.courier), 'Sélectionnez une mission active.');
        if (!provisional) requireRule(trim(body.value) === delivery.access.identificationQr,
          'Ce QR ne correspond pas au QR d’identification du colis.');
        break;
      case 'pickup':
        isMission(delivery);
        requireRule(status.parcel === 'waiting', 'L’enlèvement a déjà été enregistré.');
        if (!provisional) checkToken(state, delivery, 'pickupQr', body.value);
        status.parcel = 'collected';
        delivery.proofs.push(evidence(state, 'pickup'));
        break;
      case 'transit':
        isMission(delivery);
        requireRule(status.parcel === 'collected', 'Confirmez d’abord l’enlèvement.');
        status.parcel = 'in_transit';
        break;
      case 'receipt-qr':
      case 'receipt-code': {
        if (status.parcel !== 'handed_over') isMission(delivery);
        checkReceipt(delivery, body);
        const key = action === 'receipt-qr' ? 'receiptQr' : 'code';
        if (provisional) {
          requireRule(delivery.authorized || !(['high','financial'].includes(delivery.risk) || delivery.payment === 'cash'),
            'La validation de cette course sensible requiert une connexion simulée ou une autorisation. Déclarez une non-remise si nécessaire.');
        } else checkToken(state, delivery, key, key === 'code' ? body.code : body.value);
        delivery.proofs.push(evidence(state, action, body));
        handover(state, delivery, provisional ? 'pending' : 'confirmed');
        break;
      }
      case 'alternative': {
        isMission(delivery);
        checkReceipt(delivery, body);
        const record = evidence(state, trim(body.method, 30), body);
        alternative(delivery, record, body);
        delivery.proofs.push(record);
        incident(state, delivery, record.method, record.note);
        handover(state, delivery, 'review');
        break;
      }
      case 'failed':
        isMission(delivery);
        requireRule(['waiting','collected','in_transit'].includes(status.parcel)
          && ['absent','refused','high_risk','other'].includes(body.reason), 'Renseignez le motif de non-remise.');
        delivery.returnNeeded = status.parcel !== 'waiting';
        status.parcel = 'not_delivered';
        incident(state, delivery, body.reason, trim(body.note, 500));
        release(state, delivery);
        break;
      case 'return':
        returned(delivery);
        break;
      case 'cash':
        requireRule(delivery.payment === 'cash' && delivery.paymentState === 'pending'
          && ['in_transit','handed_over'].includes(status.parcel), 'Aucun encaissement n’est à déclarer pour cette course.');
        requireRule(Number(body.amount) === delivery.amount, 'Le montant doit correspondre au montant prévu.');
        delivery.paymentState = 'collected';
        delivery.proofs.push(evidence(state, 'cash'));
        break;
      default: throw new Error('Action indisponible pour le livreur.');
    }
  }

  function reminder(state, delivery, kind, role = 'system') {
    delivery.reminders.push({time: stamp(state), kind, channel: kind === 'supervision' ? 'Supervision' : 'SMS simulé'});
    log(state, delivery, kind, role);
  }

  function controlAction(state, delivery, action, body) {
    const status = delivery.status;
    const note = trim(body.note, 500);
    switch (action) {
      case 'assign':
        requireRule(status.parcel === 'waiting' && !active.has(status.courier), 'Cette course ne peut plus être affectée.');
        requireRule(state.courier.state === 'available', 'Le livreur de la maquette doit être disponible.');
        delivery.courierName = trim(body.courier, 100) || state.courier.name;
        Object.assign(state.courier, {name: delivery.courierName, state: 'assigned'});
        status.courier = 'assigned';
        break;
      case 'authorize':
        requireRule(['collected','in_transit'].includes(status.parcel), 'L’autorisation concerne un colis déjà collecté.');
        requireRule(note, 'Documentez l’autorisation exceptionnelle.');
        delivery.authorized = true;
        break;
      case 'review':
        requireRule(note && ['confirm','review','dispute'].includes(body.outcome), 'Indiquez le résultat et le motif de la vérification.');
        if (body.outcome === 'confirm') {
          requireRule(status.parcel === 'handed_over', 'Une remise effective doit être déclarée.');
          status.validation = 'confirmed';
          delivery.access.receiptUsed = true;
          delivery.incident = null;
          delivery.proofs.push(evidence(state, 'control', body));
        } else if (body.outcome === 'dispute') {
          status.validation = 'disputed';
          incident(state, delivery, 'dispute', note);
        } else {
          requireRule(status.parcel === 'handed_over' || status.validation === 'disputed',
            'Aucun dossier de remise ou de litige à vérifier.');
          status.validation = 'review';
        }
        break;
      case 'return': returned(delivery); break;
      case 'verify-payment':
        requireRule(delivery.payment === 'cash' && delivery.paymentState === 'collected',
          'Un encaissement à contrôler doit être déclaré.');
        delivery.paymentState = 'verified';
        break;
      case 'hold':
      case 'unhold':
        requireRule(status.finance !== 'settled' && note, 'Renseignez le motif financier sur une course non réglée.');
        delivery.manualHold = action === 'hold';
        break;
      case 'settle':
        requireRule(status.finance === 'eligible', 'La course doit être éligible au règlement.');
        status.finance = 'settled';
        break;
      case 'remind':
        requireRule(status.parcel === 'handed_over' && ['pending','review'].includes(status.validation), 'Aucune remise en attente de confirmation.');
        reminder(state, delivery, 'manual-reminder', 'control');
        return;
      case 'escalate':
        requireRule(note, 'Précisez le motif de transfert à la supervision.');
        incident(state, delivery, 'supervision', note);
        reminder(state, delivery, 'supervision', 'control');
        break;
      default: throw new Error('Action inconnue pour KIYA Control.');
    }
  }

  function apply(state, delivery, action, body, role, provisional = false) {
    if (role === 'pro') proAction(state, delivery, action, body, provisional);
    else if (role === 'control') controlAction(state, delivery, action, body);
    else if (role === 'client' && action === 'pay') {
      requireRule(delivery.payment === 'prepaid' && delivery.paymentState === 'pending', 'Aucun paiement d’avance à simuler.');
      delivery.paymentState = 'verified';
    } else throw new Error('Action non autorisée dans ce rôle.');
    finance(delivery);
    log(state, delivery, action, role, trim(body.note, 500));
    return delivery;
  }

  function projected(state, ref) {
    const projection = {...state, courier: {...state.courier}};
    const delivery = copy(get(state, ref));
    for (const item of state.queue.filter(item => item.reference === ref && !item.failed)) {
      try { apply(projection, delivery, item.action, item.body, 'pro', true); delivery.queued = true; }
      catch { break; }
    }
    return delivery;
  }

  function snapshotBody(body) {
    return {...body, signature: body.signature ? true : null, photo: body.photo && body.photoConsent ? true : null};
  }

  function sync(state, connected) {
    requireRule(!state.offline && connected, 'Rétablissez la connexion de la maquette.');
    let sent = 0;
    const blocked = new Set();
    const all = [];
    for (const item of state.queue) {
      if (item.failed || blocked.has(item.reference)) {
        all.push(item);
        continue;
      }
      try {
        apply(state, get(state, item.reference), item.action, item.body, 'pro');
        sent++;
      } catch (error) {
        item.failed = error.message;
        blocked.add(item.reference);
        all.push(item);
      }
    }
    state.queue = all;
    return {sent, pending: all.filter(item => !item.failed).length, failed: all.filter(item => item.failed).length};
  }

  function advance(state, minutes) {
    requireRule(Number.isSafeInteger(minutes) && minutes > 0 && minutes <= 43200, 'Renseignez une durée de simulation valide.');
    state.offset += minutes * 60000;
    deadlines(state);
    return {time: stamp(state)};
  }

  function deadlines(state) {
    const at = Date.parse(stamp(state));
    for (const delivery of Object.values(state.deliveries)) {
      if (!delivery.handedOverAt || !['pending','review'].includes(delivery.status.validation)) continue;
      const elapsed = (at - Date.parse(delivery.handedOverAt)) / 60000;
      const known = new Set(delivery.reminders.map(entry => entry.kind));
      for (const [kind, setting] of [['reminder','reminderMinutes'],['retry','retryMinutes'],['supervision','supervisionMinutes']]) {
        if (elapsed < state.settings[setting] || known.has(kind)) continue;
        reminder(state, delivery, kind);
        if (kind === 'supervision') incident(state, delivery, 'supervision', 'Délai de vérification dépassé.');
      }
    }
  }

  function updateSettings(state, changes) {
    const next = {...state.settings};
    for (const name of Object.keys(settingsDefaults)) {
      if (changes[name] === undefined) continue;
      const value = Number(changes[name]);
      requireRule(Number.isSafeInteger(value) && value > 0 && value <= 43200, 'Chaque délai doit être un nombre entier positif.');
      next[name] = value;
    }
    requireRule(next.normalSeconds <= next.alternativeSeconds && next.alternativeSeconds <= next.releaseSeconds,
      'Les délais de tentative, d’alternative et de libération doivent être croissants.');
    requireRule(next.reminderMinutes <= next.retryMinutes && next.retryMinutes <= next.supervisionMinutes,
      'Les délais de relance et de supervision doivent être croissants.');
    state.settings = next;
    deadlines(state);
    return next;
  }

  function guest(state, token, action, body) {
    const delivery = Object.values(state.deliveries).find(item => token === item.access.guestToken);
    requireRule(delivery && Date.parse(stamp(state)) < delivery.access.expiresAt, 'Lien destinataire de démonstration invalide ou expiré.');
    if (action === 'confirm') {
      checkReceipt(delivery, body);
      delivery.access.receiptUsed = true;
      delivery.proofs.push(evidence(state, 'guest'));
      handover(state, delivery, 'confirmed');
    } else if (action === 'dispute') {
      const note = trim(body.reason, 500);
      requireRule(note, 'Décrivez le problème à signaler.');
      const contest = delivery.status.parcel === 'handed_over';
      if (contest) delivery.status.validation = 'disputed';
      incident(state, delivery, contest ? 'dispute' : 'reported_issue', note);
    } else if (action === 'resend') {
      requireRule(!delivery.access.receiptUsed, 'La réception est déjà confirmée.');
      reminder(state, delivery, 'resend', 'guest');
    } else if (action === 'contact') {
      requireRule(delivery.status.courier === 'on_mission', 'Le contact simulé est disponible pendant la mission.');
    } else if (action !== 'view') throw new Error('Action destinataire inconnue.');
    if (action !== 'view') {
      finance(delivery);
      log(state, delivery, action, 'guest', action === 'contact' ? 'Demande de contact simulée.' : '');
    }
    const ready = !delivery.access.receiptUsed && !['not_delivered','returned'].includes(delivery.status.parcel);
    return {
      delivery: {...view(delivery, 'guest'), recipient: {address: delivery.recipient.address}},
      code: ready ? delivery.access.code : null,
      receiptQr: ready ? delivery.access.receiptQr : null,
      contact: {label:'Contacter le livreur dans la maquette', available:delivery.status.courier === 'on_mission'}
    };
  }

  function access(state, ref, role) {
    requireRule(role === 'client', 'Ces justificatifs sont réservés à l’expéditeur.');
    const delivery = get(state, ref);
    const data = delivery.access;
    requireRule(Date.parse(stamp(state)) < data.expiresAt, 'Le lien de démonstration a expiré.');
    return {guestToken: data.guestToken, pickupQr: data.pickupUsed ? null : data.pickupQr,
      identificationQr: data.identificationQr,
      notifications: [{channel:'SMS simulé', status:'simulation', reference:ref,
        message:'Votre colis KIYA ' + ref + ' est en route. Utilisez votre lien destinataire et communiquez votre code après la remise.'}]};
  }

  function assertRole(role) { requireRule(roles.has(role), 'Profil de la maquette inconnu.'); }

  const methods = {
    context: state => ({offline: state.offline}),
    get: (state, ref, role = 'client') => {
      assertRole(role);
      const delivery = role === 'pro' ? projected(state, ref) : get(state, ref);
      requireRule(role !== 'pro' || delivery.courierName, 'Cette course attend une affectation.');
      return view(delivery, role);
    },
    list: (state, role = 'client') => {
      assertRole(role);
      return Object.values(state.deliveries).reverse().filter(d => role !== 'pro' || d.courierName)
        .map(d => view(role === 'pro' ? projected(state, d.reference) : d, role));
    },
    create: (state, input) => {
      const ref = 'KY-' + String(state.next).padStart(5, '0');
      const delivery = deliveryFrom(state, ref, input);
      log(state, delivery, 'create', 'client');
      state.deliveries[ref] = delivery;
      state.next++;
      return view(delivery, 'client');
    },
    access,
    guest: (state, token, action = 'view', body = {}) => guest(state, token, action, body),
    lookup: (state, ref, last4) => {
      const delivery = get(state, ref);
      requireRule(/^\d{4}$/.test(last4) && digits(delivery.recipient.phone).slice(-4) === last4,
        'Référence ou vérification incorrecte.');
      return view(delivery, 'guest');
    },
    act: (state, ref, action, body = {}, role = 'client', connected = true) => {
      assertRole(role);
      const delivery = get(state, ref);
      requireRule(role !== 'pro' || delivery.courierName, 'Cette course doit être affectée.');
      if (role === 'pro' && (state.offline || !connected)) {
        requireRule(queuedActions.has(action), 'Action indisponible hors connexion.');
        const draft = projected(state, ref);
        const localBody = snapshotBody(body);
        apply({...state, courier:{...state.courier}}, draft, action, localBody, role, true);
        state.queue.push({reference:ref, action, body:localBody});
        draft.queued = true;
        return view(draft, role);
      }
      return view(apply(state, delivery, action, snapshotBody(body), role), role);
    },
    courierState: state => state.courier,
    setCourier: (state, value) => {
      requireRule(!state.offline, 'Cette action nécessite la connexion simulée.');
      requireRule(['available','unavailable'].includes(value), 'Choisissez Disponible ou Indisponible.');
      requireRule(!Object.values(state.deliveries).some(d => active.has(d.status.courier)), 'Terminez la mission active avant de changer la disponibilité.');
      state.courier.state = value;
      return state.courier;
    },
    settings: state => state.settings,
    saveSettings: updateSettings,
    advanceClock: advance,
    setOffline: (state, value) => {
      state.offline = Boolean(value);
      return {offline: state.offline};
    },
    queueSize: state => state.queue.length,
    sync: (state, connected = true) => sync(state, connected),
    reset: () => { save(seed()); return {reset: true}; }
  };

  window.KiyaDemoDispatch = (method, args = []) => {
    requireRule(Object.hasOwn(methods, method), 'Action de la maquette inconnue.');
    if (method === 'reset') return {value: methods.reset(), offline: false};
    const state = load();
    deadlines(state);
    try {
      return {value: copy(methods[method](state, ...args)), offline: state.offline};
    } finally { save(state); }
  };
})();
