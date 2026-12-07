const receiptOverlay = document.getElementById('receipt-overlay');
const receiptDialog = document.getElementById('receipt-sheet');
const receiptOpen = document.getElementById('receipt-open');
const receiptClose = document.getElementById('receipt-close');
const receiptValidate = document.getElementById('receipt-validate');
const receiptViewport = receiptOverlay.parentElement.querySelector('.kiya-phone__viewport');

function closeReceipt() {
  receiptOverlay.hidden = true;
  receiptViewport.inert = false;
  document.documentElement.classList.remove('receipt-is-open');
  receiptOpen.focus({ preventScroll: true });
}

receiptOpen.hidden = false;
receiptOpen.addEventListener('click', () => {
  receiptOverlay.hidden = false;
  receiptViewport.inert = true;
  document.documentElement.classList.add('receipt-is-open');
  receiptDialog.scrollTop = 0;
  receiptClose.focus({ preventScroll: true });
});

receiptClose.addEventListener('click', closeReceipt);
receiptOverlay.addEventListener('click', (event) => {
  if (event.target === receiptOverlay) closeReceipt();
});

receiptDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeReceipt();
    return;
  }
  if (event.key !== 'Tab') return;
  const wrapping = event.shiftKey ? document.activeElement === receiptClose : document.activeElement === receiptValidate;
  if (wrapping) {
    event.preventDefault();
    (event.shiftKey ? receiptValidate : receiptClose).focus();
  }
});

receiptValidate.addEventListener('click', () => {
  closeReceipt();
  document.getElementById('receipt-reminder').hidden = true;
  document.getElementById('receipt-status').classList.add('receipt-status--delivered');
  document.querySelector('#receipt-status svg, #receipt-status i')?.remove();
  document.getElementById('receipt-status-label').textContent = 'Colis remis';
  document.getElementById('receipt-map-label').textContent = 'Trajet terminé · Cotonou';
  document.getElementById('receipt-eta').hidden = true;
  document.getElementById('receipt-delivered-step').hidden = false;
  document.getElementById('receipt-confirmation').hidden = false;
  document.getElementById('receipt-confirmation-title').focus();
});
