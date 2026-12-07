(() => {
  const overlay = document.getElementById('address-picker');
  if (!overlay) return;

  const viewport = overlay.parentElement.querySelector('.kiya-phone__viewport');
  const sheet = overlay.querySelector('.delivery-map-sheet');
  const closeButton = overlay.querySelector('.delivery-map-close');
  const heading = overlay.querySelector('#address-picker-title');
  const help = overlay.querySelector('#address-picker-help');
  const canvas = overlay.querySelector('.delivery-map-canvas');
  const list = overlay.querySelector('.delivery-map-list');
  const status = document.getElementById('address-picker-status');
  const triggers = [...document.querySelectorAll('[data-address-picker]')];
  const landmarks = [
    { label: 'Haie Vive', address: 'Haie Vive, Cotonou', left: 30, top: 58 },
    { label: 'Ganhi', address: 'Ganhi, Cotonou', left: 73, top: 64 },
    { label: 'Fidjrossè', address: 'Fidjrossè Plage, Cotonou', left: 14, top: 79 },
    { label: 'Cadjèhoun', address: 'Cadjèhoun, Cotonou', left: 46, top: 77 },
    { label: 'Akpakpa', address: 'Akpakpa, Cotonou', left: 86, top: 43 },
    { label: 'Étoile Rouge', address: 'Étoile Rouge, Cotonou', left: 54, top: 35 },
  ];

  let opener;
  let addressInput;

  function closePicker() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    viewport.inert = false;
    document.body.removeAttribute('data-delivery-map-open');
    opener.focus({ preventScroll: true });
  }

  function selectAddress(landmark) {
    addressInput.value = landmark.address;
    addressInput.dispatchEvent(new Event('input', { bubbles: true }));
    addressInput.dispatchEvent(new Event('change', { bubbles: true }));
    const kind = opener.dataset.addressKind;
    closePicker();
    status.textContent = 'Adresse de ' + kind + ' sélectionnée : ' + landmark.address;
  }

  landmarks.forEach((landmark) => {
    const mapButton = document.createElement('button');
    mapButton.type = 'button';
    mapButton.className = 'delivery-map-pin';
    mapButton.style.setProperty('--pin-left', landmark.left + '%');
    mapButton.style.setProperty('--pin-top', landmark.top + '%');
    mapButton.textContent = landmark.label;
    mapButton.addEventListener('click', () => selectAddress(landmark));
    canvas.append(mapButton);

    const item = document.createElement('li');
    const choice = document.createElement('button');
    const label = document.createElement('strong');
    const address = document.createElement('span');
    choice.type = 'button';
    label.textContent = landmark.label;
    address.textContent = landmark.address;
    choice.append(label, address);
    choice.addEventListener('click', () => selectAddress(landmark));
    item.append(choice);
    list.append(item);
  });

  triggers.forEach((trigger) => {
    trigger.hidden = false;
    trigger.addEventListener('click', () => {
      opener = trigger;
      addressInput = document.getElementById(trigger.dataset.addressPicker);
      const kind = trigger.dataset.addressKind;
      heading.textContent = kind === 'collecte' ? 'Choisir la collecte' : 'Choisir la destination';
      help.textContent = 'Sélectionnez un repère à Cotonou sur la carte de démonstration ou dans la liste.';
      document.body.setAttribute('data-delivery-map-open', '');
      overlay.hidden = false;
      closeButton.focus({ preventScroll: true });
      viewport.inert = true;
      overlay.querySelector('.delivery-map-body').scrollTop = 0;
    });
  });

  closeButton.addEventListener('click', closePicker);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePicker();
  });
  sheet.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePicker();
      return;
    }
    if (event.key !== 'Tab') return;
    const buttons = [...sheet.querySelectorAll('button')];
    const first = buttons[0];
    const last = buttons.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
})();
