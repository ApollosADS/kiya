/* KIYA Control — gestion des comptes livreurs : créer, modifier, bannir, réactiver, supprimer.
   Données fictives conservées dans le navigateur (localStorage), aucune donnée n'est envoyée. */
(() => {
  'use strict';
  const KEY = 'kiya-admin-couriers-v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = (...a) => KiyaApp.el(...a);
  const icon = (n) => KiyaDS.icon(n);
  const toast = (m, t) => KiyaDS.toast(m, { type: t || 'success' });

  const BLOOD = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'];
  const ZONES = ['Cotonou centre', 'Cotonou ouest', 'Cotonou est', 'Abomey-Calavi'];
  const STATES = {
    mission: { kind: 'transit', icon: 'bike', label: 'En mission' },
    free: { kind: 'done', icon: 'circle-check', label: 'Disponible' },
    off: { kind: 'offline', icon: 'wifi-off', label: 'Hors ligne' },
    banned: { kind: 'error', icon: 'ban', label: 'Banni' }
  };
  const SEED = [
    { id: 'LIV-0012', first: 'Moussa', last: 'Kora', phone: '0196452210', blood: 'O+', plate: '2ET 9133', zone: 'Cotonou centre', birth: '1994-05-12', emergencyName: 'Awa Kora', emergencyPhone: '0197004411', state: 'mission', rating: '4,9', since: '2026-03-02' },
    { id: 'LIV-0015', first: 'Fidèle', last: 'Agossou', phone: '0197110842', blood: 'A+', plate: '3FT 2210', zone: 'Cotonou ouest', birth: '1991-11-03', emergencyName: '', emergencyPhone: '', state: 'mission', rating: '4,8', since: '2026-03-20' },
    { id: 'LIV-0021', first: 'Bernadette', last: 'Hounkpè', phone: '0195304418', blood: 'B+', plate: '1GH 4471', zone: 'Cotonou est', birth: '1996-02-27', emergencyName: 'Paul Hounkpè', emergencyPhone: '0161223344', state: 'free', rating: '4,9', since: '2026-05-11' },
    { id: 'LIV-0027', first: 'Ulrich', last: 'Zinsou', phone: '0194726103', blood: 'O−', plate: '2AB 7820', zone: 'Abomey-Calavi', birth: '1999-08-15', emergencyName: '', emergencyPhone: '', state: 'off', rating: '4,6', since: '2026-07-01' },
    { id: 'LIV-0031', first: 'Rachidi', last: 'Sanni', phone: '0191053387', blood: 'AB+', plate: '4KL 1156', zone: 'Cotonou centre', birth: '1989-01-30', emergencyName: '', emergencyPhone: '', state: 'banned', rating: '4,3', since: '2026-08-14',
      ban: { reason: 'Encaissements non reversés', note: '3 encaissements en espèces non reversés malgré deux relances.', at: '2026-12-04T10:15:00+01:00', by: 'Adjovi Béatrice' } }
  ];
  const FLEET = ['2ET 9133', '3FT 2210', '1GH 4471', '2AB 7820', '4KL 1156', '5BC 3302', '5BC 3310', '6DE 0418', '6DE 0425'];

  let list = load();
  let selected = null;
  let editing = null;   // id en cours de modification, null = création
  let photoData = null; // photo choisie dans le formulaire

  function load() {
    try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) return v; } catch (_) { /* données illisibles */ }
    return SEED.map((c) => ({ ...c }));
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(list)); }
    catch (_) { toast('Stockage du navigateur plein : la photo est peut-être trop lourde.', 'error'); }
  }
  const byId = (id) => list.find((c) => c.id === id);
  const fullName = (c) => c.first + ' ' + c.last;
  const fmtPhone = (d) => '+229 ' + String(d).replace(/(\d{2})(?=\d)/g, '$1 ');
  const digits = (v) => String(v || '').replace(/\D/g, '');
  const normPlate = (v) => String(v || '').toUpperCase().replace(/\s+/g, ' ').trim();
  const day = (iso) => iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Porto-Novo' }).format(new Date(iso)) : '—';
  function nextId() {
    const n = list.reduce((m, c) => Math.max(m, Number(c.id.slice(4)) || 0), 0) + 1;
    return 'LIV-' + String(n).padStart(4, '0');
  }
  function avatar(c, size) {
    const a = el('span', { class: 'k-avatar' + (size ? ' k-avatar--' + size : ''), 'aria-hidden': 'true' });
    if (c.photo) a.append(el('img', { src: c.photo, alt: '' })); else a.append(KiyaApp.initials(fullName(c)));
    return a;
  }
  function stateBadge(state) {
    const s = STATES[state] || STATES.off;
    const b = el('span', { class: 'k-badge k-badge--' + s.kind });
    b.append(icon(s.icon), s.label);
    return b;
  }

  /* ---------- Tableau ---------- */
  function render() {
    const q = ($('#courier-search').value || '').trim().toLowerCase();
    const cat = $('#courier-filter [aria-pressed="true"]')?.dataset.cat || 'all';
    const rows = list.filter((c) => (cat === 'all' || c.state === cat)
      && (!q || [fullName(c), c.phone, c.plate, c.id].join(' ').toLowerCase().includes(q)));
    const body = $('#courier-rows');
    body.replaceChildren(...rows.map((c) => el('tr', { class: (c.id === selected ? 'is-selected ' : '') + (c.state === 'banned' ? 'is-banned' : '') },
      el('td', {}, el('button', { class: 'k-table__btn', type: 'button', 'data-open': c.id, style: 'text-decoration:none' },
        el('span', { class: 'k-row', style: '--k-gap:10px' }, avatar(c, 'sm'),
          el('span', { class: 'k-stack', style: '--k-gap:0' }, el('span', { text: fullName(c) }), el('span', { class: 'k-caption k-num', text: c.id }))))),
      el('td', { class: 'k-num', style: 'white-space:nowrap', text: c.phone.replace(/(\d{2})(?=\d)/g, '$1 ') }),
      el('td', {}, el('span', { class: 'k-plate', text: c.plate })),
      el('td', {}, el('span', { class: 'k-blood', title: 'Groupe sanguin' }, c.blood)),
      el('td', { style: 'white-space:nowrap', text: c.zone || '—' }),
      el('td', {}, stateBadge(c.state)),
      el('td', {}, el('span', { class: 'k-row-actions' },
        el('button', { class: 'k-btn k-btn--icon k-btn--sm k-btn--ghost', type: 'button', 'data-edit': c.id, 'aria-label': 'Modifier ' + fullName(c), title: 'Modifier' }, icon('pencil')),
        c.state === 'banned'
          ? el('button', { class: 'k-btn k-btn--icon k-btn--sm k-btn--ghost', type: 'button', 'data-unban': c.id, 'aria-label': 'Réactiver ' + fullName(c), title: 'Réactiver' }, icon('rotate-ccw'))
          : el('button', { class: 'k-btn k-btn--icon k-btn--sm k-btn--ghost', type: 'button', 'data-ban': c.id, 'aria-label': 'Bannir ' + fullName(c), title: 'Bannir' }, icon('ban')),
        el('button', { class: 'k-btn k-btn--icon k-btn--sm k-btn--ghost', type: 'button', 'data-delete': c.id, 'aria-label': 'Supprimer ' + fullName(c), title: 'Supprimer', style: 'color:var(--k-error)' }, icon('trash')))))));
    if (!rows.length) body.append(el('tr', { class: 'k-table__empty' }, el('td', { colspan: '7', text: list.length ? 'Aucun livreur ne correspond à ce filtre.' : 'Aucun compte livreur. Inscrivez le premier.' })));
    $('#courier-count').textContent = rows.length + (rows.length > 1 ? ' livreurs' : ' livreur');
    const n = (s) => list.filter((c) => c.state === s).length;
    $('#kpi-total').textContent = list.length - n('banned');
    $('#kpi-mission').textContent = n('mission');
    $('#kpi-free').textContent = n('free');
    $('#kpi-banned').textContent = n('banned');
    $$('#courier-filter [data-cat]').forEach((b) => {
      const k = b.dataset.cat;
      const cnt = b.querySelector('.k-chip__count');
      if (cnt) cnt.textContent = k === 'all' ? list.length : n(k);
    });
    renderPanel();
  }

  /* ---------- Fiche détaillée ---------- */
  function renderPanel() {
    const c = selected && byId(selected);
    if (!c) { KiyaDS.close('courier-sheet'); return; }
    $('#cp-avatar').replaceWith(Object.assign(avatar(c, 'xl'), { id: 'cp-avatar' }));
    $('#cp-name').textContent = fullName(c);
    $('#cp-id').textContent = c.id + ' · inscrit le ' + day(c.since);
    $('#cp-state').replaceChildren(stateBadge(c.state));
    const rows = [['Téléphone', fmtPhone(c.phone)], ['Moto attribuée', c.plate], ['Groupe sanguin', c.blood], ['Zone', c.zone || '—'],
      ['Date de naissance', c.birth ? day(c.birth) : '—'], ['Contact d’urgence', c.emergencyName ? c.emergencyName + ' · ' + fmtPhone(c.emergencyPhone) : '—'], ['Note', c.rating || 'Nouveau']];
    $('#cp-info').replaceChildren(...rows.map(([a, b]) => el('div', {}, el('dt', { text: a }), el('dd', { text: b }))));
    const ban = $('#cp-ban');
    ban.hidden = c.state !== 'banned';
    if (c.ban) $('#cp-ban-text').textContent = c.ban.reason + ' · le ' + day(c.ban.at) + ' par ' + c.ban.by + (c.ban.note ? '. ' + c.ban.note : '');
    $('#cp-ban-btn').hidden = c.state === 'banned';
    $('#cp-unban-btn').hidden = c.state !== 'banned';
    $('#cp-edit-btn').dataset.edit = c.id;
    $('#cp-ban-btn').dataset.ban = c.id;
    $('#cp-unban-btn').dataset.unban = c.id;
    $('#cp-delete-btn').dataset.delete = c.id;
  }

  /* ---------- Formulaire créer / modifier ---------- */
  const form = () => $('#courier-form');
  function setError(name, msg) {
    const f = form().querySelector(`[name="${name}"]`);
    const field = name === 'photo' ? $('#photo-field') : f.closest('.k-field');
    const help = field.querySelector('[data-error]');
    field.classList.toggle(name === 'photo' ? 'k-photo-field--error' : 'k-field--error', Boolean(msg));
    if (help) { help.textContent = msg || help.dataset.help || ''; help.hidden = !msg && !help.dataset.help; }
    if (f && name !== 'photo') f.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function showPhoto(src) {
    const box = $('#photo-preview');
    box.replaceChildren(src ? el('img', { src, alt: 'Photo du livreur' }) : icon('camera'));
    box.classList.toggle('has-photo', Boolean(src));
    $('#photo-remove').hidden = !src;
    $('#photo-pick-label').textContent = src ? 'Changer la photo' : 'Ajouter une photo';
  }
  function openForm(id) {
    editing = id || null;
    const c = id ? byId(id) : null;
    const f = form();
    f.reset();
    ['photo', 'first', 'last', 'phone', 'blood', 'plate', 'emergencyPhone'].forEach((n) => setError(n, ''));
    $('#courier-form-title').textContent = c ? 'Modifier le compte' : 'Inscrire un livreur';
    $('#courier-form-sub').textContent = c ? fullName(c) + ' · ' + c.id : 'Un matricule sera attribué automatiquement : ' + nextId();
    $('#courier-form-submit').lastChild.textContent = c ? 'Enregistrer les modifications' : 'Créer le compte';
    photoData = c ? c.photo || null : null;
    showPhoto(photoData);
    if (c) {
      for (const k of ['first', 'last', 'blood', 'plate', 'zone', 'birth', 'emergencyName']) f.elements[k].value = c[k] || '';
      f.elements.phone.value = c.phone.replace(/(\d{2})(?=\d)/g, '$1 ');
      f.elements.emergencyPhone.value = (c.emergencyPhone || '').replace(/(\d{2})(?=\d)/g, '$1 ');
    }
    KiyaDS.open('courier-drawer');
    setTimeout(() => f.elements.first.focus(), 60);
  }
  function readPhoto(file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setError('photo', 'Format accepté : JPG, PNG ou WebP.'); return; }
    if (file.size > 5 * 1024 * 1024) { setError('photo', 'La photo dépasse 5 Mo. Choisissez une image plus légère.'); return; }
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      // recadrage carré et réduction à 192 px pour rester léger
      const s = Math.min(img.width, img.height);
      const cv = document.createElement('canvas');
      cv.width = cv.height = 192;
      cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 192, 192);
      photoData = cv.toDataURL('image/jpeg', 0.85);
      URL.revokeObjectURL(url);
      setError('photo', '');
      showPhoto(photoData);
    };
    img.onerror = () => { URL.revokeObjectURL(url); setError('photo', 'Image illisible. Essayez un autre fichier.'); };
    img.src = url;
  }
  function submitForm(e) {
    e.preventDefault();
    const f = form();
    const v = (n) => f.elements[n].value.trim();
    const data = {
      first: v('first'), last: v('last'), phone: digits(v('phone')), blood: v('blood'), plate: normPlate(v('plate')),
      zone: v('zone'), birth: v('birth'), emergencyName: v('emergencyName'), emergencyPhone: digits(v('emergencyPhone'))
    };
    const errors = {};
    if (!photoData) errors.photo = 'Ajoutez une photo d’identité récente : elle est montrée au client.';
    if (data.first.length < 2) errors.first = 'Indiquez le prénom.';
    if (data.last.length < 2) errors.last = 'Indiquez le nom.';
    if (data.phone.length !== 10 || !data.phone.startsWith('01')) errors.phone = 'Numéro à 10 chiffres commençant par 01, par exemple 01 96 00 00 00.';
    else if (list.some((c) => c.phone === data.phone && c.id !== editing)) errors.phone = 'Ce numéro est déjà utilisé par un autre livreur.';
    if (!BLOOD.includes(data.blood)) errors.blood = 'Choisissez le groupe sanguin.';
    if (!/^\d[A-Z]{2} \d{4}$/.test(data.plate)) errors.plate = 'Format attendu : 1 chiffre, 2 lettres, 4 chiffres. Exemple : 2ET 9133.';
    else {
      const other = list.find((c) => c.plate === data.plate && c.id !== editing && c.state !== 'banned');
      if (other) errors.plate = 'Cette moto est déjà attribuée à ' + fullName(other) + '.';
    }
    if (data.emergencyPhone && data.emergencyPhone.length !== 10) errors.emergencyPhone = 'Numéro à 10 chiffres, ou laissez vide.';
    ['photo', 'first', 'last', 'phone', 'blood', 'plate', 'emergencyPhone'].forEach((n) => setError(n, errors[n]));
    const firstErr = Object.keys(errors)[0];
    if (firstErr) {
      KiyaApp.say($('#courier-form-status'), Object.keys(errors).length > 1 ? 'Corrigez les ' + Object.keys(errors).length + ' champs signalés.' : 'Corrigez le champ signalé.', true);
      (firstErr === 'photo' ? $('#photo-pick') : f.elements[firstErr]).focus();
      return;
    }
    KiyaApp.say($('#courier-form-status'), '');
    data.photo = photoData;
    if (editing) {
      Object.assign(byId(editing), data);
      selected = editing;
      toast('Compte de ' + data.first + ' ' + data.last + ' mis à jour. Modification tracée dans le journal d’audit.');
    } else {
      const c = { id: nextId(), ...data, state: 'off', rating: '', since: new Date().toISOString() };
      list.unshift(c);
      selected = c.id;
      toast('Compte créé : ' + c.id + '. Un SMS de bienvenue est envoyé au ' + fmtPhone(c.phone) + ' (simulation).');
    }
    save();
    KiyaDS.close('courier-drawer');
    render();
  }

  /* ---------- Bannir / réactiver / supprimer ---------- */
  let target = null;
  function askBan(id) {
    target = id;
    const c = byId(id);
    $('#ban-name').textContent = fullName(c);
    $('#ban-mission').hidden = c.state !== 'mission';
    $('#ban-form').reset();
    KiyaApp.say($('#ban-status'), '');
    KiyaDS.open('ban-modal');
  }
  function confirmBan() {
    const reason = $('#ban-reason').value;
    const note = $('#ban-note').value.trim();
    if (!reason) { KiyaApp.say($('#ban-status'), 'Choisissez le motif du bannissement.', true); $('#ban-reason').focus(); return; }
    if (note.length < 10) { KiyaApp.say($('#ban-status'), 'Décrivez les faits en au moins 10 caractères : la note est conservée au dossier.', true); $('#ban-note').focus(); return; }
    const c = byId(target);
    c.state = 'banned';
    c.ban = { reason, note, at: new Date().toISOString(), by: 'Adjovi Béatrice' };
    save();
    KiyaDS.close('ban-modal');
    selected = c.id;
    render();
    toast(fullName(c) + ' est banni : connexion bloquée et plus aucune mission. La moto ' + c.plate + ' peut être réattribuée.');
  }
  function unban(id) {
    const c = byId(id);
    const taken = list.find((o) => o.plate === c.plate && o.id !== c.id && o.state !== 'banned');
    if (taken) { toast('La moto ' + c.plate + ' est attribuée à ' + fullName(taken) + '. Modifiez d’abord la moto de ce compte.', 'error'); openForm(id); return; }
    c.state = 'off';
    delete c.ban;
    save();
    render();
    toast(fullName(c) + ' est réactivé. Il peut se reconnecter et recevoir des missions.');
  }
  function askDelete(id) {
    target = id;
    const c = byId(id);
    const busy = c.state === 'mission';
    $('#delete-name').textContent = fullName(c);
    $('#delete-busy').hidden = !busy;
    $('#delete-confirm').disabled = busy;
    $('#delete-input').value = '';
    $('#delete-input').closest('.k-field').hidden = busy;
    $('#delete-expected').textContent = c.id;
    KiyaApp.say($('#delete-status'), '');
    KiyaDS.open('delete-modal');
  }
  function confirmDelete() {
    const c = byId(target);
    if ($('#delete-input').value.trim().toUpperCase() !== c.id) {
      KiyaApp.say($('#delete-status'), 'Saisissez exactement ' + c.id + ' pour confirmer.', true);
      $('#delete-input').focus();
      return;
    }
    list = list.filter((o) => o.id !== c.id);
    if (selected === c.id) selected = null;
    save();
    KiyaDS.close('delete-modal');
    render();
    toast('Compte ' + c.id + ' supprimé. L’historique de ses courses reste conservé, anonymisé.');
  }

  /* ---------- Branchements ---------- */
  function start() {
    // listes du formulaire
    const blood = form().elements.blood;
    BLOOD.forEach((b) => blood.append(el('option', { value: b, text: b })));
    const zone = form().elements.zone;
    ZONES.forEach((z) => zone.append(el('option', { value: z, text: z })));
    const dl = $('#fleet-list');
    FLEET.forEach((p) => dl.append(el('option', { value: p })));

    $('#courier-search').addEventListener('input', render);
    $('#courier-filter').addEventListener('k-select', render);
    $('#courier-new').addEventListener('click', () => openForm(null));
    form().addEventListener('submit', submitForm);
    form().addEventListener('input', (e) => {
      const n = e.target.name;
      if (n && n !== 'photo' && e.target.closest('.k-field--error')) setError(n, '');
    });
    form().addEventListener('change', (e) => {
      if (e.target.tagName === 'SELECT' && e.target.closest('.k-field--error')) setError(e.target.name, '');
    });
    $('#photo-pick').addEventListener('click', () => form().elements.photo.click());
    form().elements.photo.addEventListener('change', (e) => readPhoto(e.target.files[0]));
    $('#photo-remove').addEventListener('click', () => { photoData = null; form().elements.photo.value = ''; showPhoto(null); });
    form().elements.plate.addEventListener('blur', (e) => { e.target.value = normPlate(e.target.value); });
    $('#ban-confirm').addEventListener('click', confirmBan);
    $('#delete-confirm').addEventListener('click', confirmDelete);
    $('#courier-reset').addEventListener('click', () => {
      list = SEED.map((c) => ({ ...c })); selected = null; save(); render();
      toast('Liste de démonstration rétablie.', 'info');
    });
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-open],[data-edit],[data-ban],[data-unban],[data-delete]');
      if (!t) return;
      const d = t.dataset;
      if (d.open) { selected = d.open; render(); KiyaDS.open('courier-sheet'); }
      else if (d.edit) {
        const fromSheet = t.closest('#courier-sheet');
        if (fromSheet) { KiyaDS.close('courier-sheet'); setTimeout(() => openForm(d.edit), 240); } else openForm(d.edit);
      }
      else if (d.ban) askBan(d.ban);
      else if (d.unban) unban(d.unban);
      else if (d.delete) askDelete(d.delete);
    });
    if (new URLSearchParams(location.search).get('nouveau') !== null) openForm(null);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
