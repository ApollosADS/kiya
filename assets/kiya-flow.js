/* API commune de la maquette statique KIYA. */
(() => {
  'use strict';

  const base = new URL('.', document.currentScript.src);
  const messages = new Map();
  const namespace = 'kiya-demo-livraison';
  const connectionEvents = () => new CustomEvent('kiya:sync');
  let count = 0;
  let offline = false;
  let bridge;
  let transport;

  function loadDirect() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('kiya-demo-state.js', base).href;
      script.onload = () => resolve((method, args) => window.KiyaDemoDispatch(method, args));
      script.onerror = () => reject(new Error('La maquette KIYA n’a pas pu charger ses ressources locales.'));
      document.head.appendChild(script);
    });
  }

  function reply(event) {
    if (event.source !== bridge?.contentWindow || event.data?.namespace !== namespace) return;
    const pending = messages.get(event.data.id);
    if (!pending) return;
    messages.delete(event.data.id);
    clearTimeout(pending.timeout);
    if (event.data.error) pending.reject(new Error(event.data.error));
    else pending.resolve(event.data.result);
  }

  function message(method, args) {
    return new Promise((resolve, reject) => {
      const id = ++count;
      const timeout = setTimeout(() => {
        messages.delete(id);
        reject(new Error('Le stockage de la maquette ne répond pas.'));
      }, 1200);
      messages.set(id, {resolve, reject, timeout});
      const origin = base.protocol === 'file:' ? '*' : base.origin;
      bridge.contentWindow.postMessage({namespace, id, method, args}, origin);
    });
  }

  function connect() {
    if (transport) return transport;
    transport = new Promise((resolve) => {
      bridge = document.createElement('iframe');
      bridge.hidden = true;
      bridge.title = 'Stockage de la maquette KIYA';
      bridge.src = new URL('kiya-demo-state.html', base).href;
      window.addEventListener('message', reply);
      const fallback = setTimeout(() => resolve(loadDirect()), 1500);
      bridge.addEventListener('load', () => {
        message('context', []).then((result) => {
          clearTimeout(fallback);
          offline = Boolean(result.offline);
          resolve(message);
        }, () => {
          clearTimeout(fallback);
          resolve(loadDirect());
        });
      }, {once: true});
      document.body.appendChild(bridge);
    });
    return transport;
  }

  async function request(method, ...args) {
    const channel = await connect();
    const result = await channel(method, args);
    offline = Boolean(result.offline);
    return result.value;
  }

  const dictionaries = {
    parcel: {waiting:'En attente', collected:'Collecté', in_transit:'En transit', handed_over:'Remise déclarée',
      not_delivered:'Non remis', returned:'Retourné'},
    validation: {pending:'En attente', confirmed:'Confirmée', review:'À vérifier', disputed:'Contestée'},
    courier: {available:'Disponible', assigned:'Assigné', on_mission:'En mission', unavailable:'Indisponible'},
    finance: {pending:'En attente', eligible:'Éligible au règlement', settled:'Réglé', held:'Suspendu'},
    payment: {pending:'En attente', collected:'Encaissé à vérifier', verified:'Vérifié', prepaid:'Paiement d’avance', cash:'Paiement à la livraison'},
    risk: {standard:'Standard', intermediate:'Intermédiaire', high:'Élevé', financial:'Financier'},
    method: {pickup:'QR d’enlèvement', 'receipt-qr':'QR de réception', 'receipt-code':'Code de réception',
      signature:'Signature', photo:'Photo consentie', independent:'Confirmation indépendante', exception:'Exception',
      guest:'Lien destinataire', control:'Vérification KIYA Control', cash:'Encaissement'}
  };

  function qr(host, value) {
    // Pictogramme déterministe. Le jeton à copier sert au scan simulé.
    requireElement(host);
    host.replaceChildren();
    if (typeof value !== 'string' || !value.length) return;
    const ns = 'http://www.w3.org/2000/svg';
    const size = 25;
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '-3 -3 31 31');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR illustratif de la maquette KIYA');
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.classList.add('kiya-demo-qr');
    let pixels = '';
    let state = 0;
    for (const char of value) state = (Math.imul(state, 31) + char.charCodeAt(0)) >>> 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const finder = [[0,0],[size-7,0],[0,size-7]].find(([a,b]) => x >= a-1 && x <= a+7 && y >= b-1 && y <= b+7);
        let black;
        if (finder) {
          const i = x - finder[0], j = y - finder[1];
          black = i >= 0 && i <= 6 && j >= 0 && j <= 6
            && (i === 0 || i === 6 || j === 0 || j === 6 || i >= 2 && i <= 4 && j >= 2 && j <= 4);
        } else {
          state = (Math.imul(1664525, state) + 1013904223) >>> 0;
          black = (state >>> 31) === 1;
        }
        if (black) pixels += 'M' + x + ' ' + y + 'h1v1h-1z';
      }
    }
    const shape = document.createElementNS(ns, 'path');
    shape.setAttribute('d', pixels);
    shape.setAttribute('fill', '#111111');
    svg.appendChild(shape);
    host.appendChild(svg);
  }

  function requireElement(host) {
    if (!(host instanceof Element)) throw new Error('Aperçu QR indisponible.');
  }

  const isOnline = () => !offline && navigator.onLine !== false;
  const Kiya = {
    reference: () => {
      const search = new URLSearchParams(location.search);
      return search.get('ref') || search.get('reference') || 'KY-00258';
    },
    label: (cycle, value) => dictionaries[cycle]?.[value] || value || '—',
    get: (ref, role) => request('get', ref || Kiya.reference(), role),
    list: role => request('list', role),
    create: body => request('create', body),
    access: (ref, role) => request('access', ref || Kiya.reference(), role || 'client'),
    guest: (token, action, body) => request('guest', token, action, body),
    lookup: (ref, last4) => request('lookup', String(ref).trim(), String(last4).trim()),
    act: async (ref, action, body = {}, role = 'client') => {
      const delivery = await request('act', ref, action, body, role, navigator.onLine !== false);
      if (delivery.queued) window.dispatchEvent(connectionEvents());
      return delivery;
    },
    courierState: () => request('courierState'),
    setCourier: state => request('setCourier', state),
    settings: () => request('settings'),
    saveSettings: values => request('saveSettings', values),
    advanceClock: minutes => request('advanceClock', Number(minutes)),
    queueSize: () => request('queueSize'),
    setOffline: async value => {
      const context = await request('setOffline', value);
      window.dispatchEvent(connectionEvents());
      return context;
    },
    isOnline,
    sync: async () => {
      const result = await request('sync', navigator.onLine !== false);
      window.dispatchEvent(connectionEvents());
      return result;
    },
    reset: () => request('reset'),
    qr
  };
  window.Kiya = Kiya;
  window.addEventListener('online', () => {
    if (isOnline()) Kiya.sync().catch(() => {});
  });
})();
