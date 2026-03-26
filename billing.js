document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('billing-form');
  const cardFields = document.getElementById('card-fields');
  const paymentRadios = document.querySelectorAll('input[name="payment"]');

  function syncCardVisibility() {
    const selected = document.querySelector('input[name="payment"]:checked')?.value;
    if (cardFields) {
      cardFields.style.display = selected === 'card' ? 'block' : 'none';
    }
  }

  paymentRadios.forEach((r) => r.addEventListener('change', syncCardVisibility));
  syncCardVisibility();

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      alert('Thanks — this is a demo checkout. No payment was processed.');
    });
  }
});
