for (const card of document.querySelectorAll('[data-app-preview]')) {
  const controls = card.querySelector('.app-preview-controls');
  const buttons = [...controls.querySelectorAll('[data-preview-target]')];

  controls.addEventListener('click', (event) => {
    const selected = event.target.closest('[data-preview-target]');
    if (!selected || selected.getAttribute('aria-pressed') === 'true') return;

    for (const button of buttons) {
      const active = button === selected;
      const screen = document.getElementById(button.dataset.previewTarget);
      button.setAttribute('aria-pressed', String(active));
      screen.hidden = !active;
      screen.classList.toggle('is-switching', active);
    }
  });
  controls.hidden = false;
}
