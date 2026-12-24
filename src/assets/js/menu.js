// The main menu's lists of poets. A mouse opens them by hovering (style.css); the
// arrow buttons open them by touch and keyboard, one at a time. Escape, a click
// elsewhere or moving on with the keyboard closes them.
const items = document.querySelectorAll('#nav .menu > li');
const toggles = document.querySelectorAll('#nav .sub-menu-toggle');

function closeAll(except) {
  for (const toggle of toggles) {
    if (toggle !== except) toggle.setAttribute('aria-expanded', 'false');
  }
}

for (const item of items) {
  const toggle = item.querySelector('.sub-menu-toggle');

  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    closeAll(toggle);
    toggle.setAttribute('aria-expanded', String(open));
    // Closing with the button also closes a list the mouse is hovering over.
    item.classList.toggle('is-dismissed', !open);
  });

  item.addEventListener('pointerleave', () => item.classList.remove('is-dismissed'));

  item.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !item.contains(event.relatedTarget)) {
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  for (const item of items) {
    const toggle = item.querySelector('.sub-menu-toggle');
    if (item.contains(document.activeElement) && toggle.getAttribute('aria-expanded') === 'true') {
      toggle.focus();
    }
    if (item.matches(':hover')) item.classList.add('is-dismissed');
  }
  closeAll();
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('#nav')) closeAll();
});
