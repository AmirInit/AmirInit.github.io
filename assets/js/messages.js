(() => {
  const box = document.querySelector('.calculator');
  if (!box) return;
  const tabs = box.querySelector('#tabs');
  const updates = box.querySelector('#updates');
  const count = new Intl.NumberFormat('en');
  function render() {
    box.querySelector('#tab-count').value = count.format(tabs.value);
    box.querySelector('#update-count').value = updates.value;
    box.querySelector('#sends').value = count.format(tabs.valueAsNumber * updates.valueAsNumber) + ' → 0';
  }
  box.addEventListener('input', render);
  render();
  box.hidden = false;
})();
