/*
 * Reading aids for long pages: the contents list and the notes.
 *
 * Contents (details.toc, built by the `toc` filter in .eleventy.js): open and
 * kept in view beside the text on wide screens, collapsed above it on narrow
 * ones. The link to the section being read is marked aria-current.
 *
 * Notes (markdown-it-footnote): on very wide screens each note is also shown
 * in the margin beside its reference, moved down past figures and earlier
 * notes as needed. A note that would land too far below its reference (where
 * notes crowd together) stays out of the margin. Elsewhere, and for those
 * notes, choosing a note number opens the note in a small popup instead of
 * jumping to the end of the page. Keyboard users who
 * press Enter on a note number with the margin notes showing still jump to
 * the note, and the margin copies are hidden from screen readers, which read
 * the notes at the end as before.
 */
const article = document.querySelector('main article');
const content = article?.querySelector('.entry-content');
const WIDE_TOC = window.matchMedia('(min-width: 1100px)');
const MARGIN_NOTES = window.matchMedia('(min-width: 1400px)');
const HOVER = window.matchMedia('(hover: hover) and (pointer: fine)');
// How far below its reference a margin note may be pushed before it's left out.
const MAX_DRIFT = 320;

/* ---------- Contents ---------- */

const toc = article?.querySelector('details.toc');
if (toc) {
  const summary = toc.querySelector('summary');
  const syncOpen = () => {
    toc.open = WIDE_TOC.matches;
    // Beside the text the list stays open, so its heading isn't a control.
    if (WIDE_TOC.matches) summary.setAttribute('tabindex', '-1');
    else summary.removeAttribute('tabindex');
  };
  syncOpen();
  WIDE_TOC.addEventListener('change', syncOpen);
  toc.addEventListener('toggle', () => {
    if (WIDE_TOC.matches && !toc.open) toc.open = true;
  });

  const links = [...toc.querySelectorAll('a[href^="#"]')];
  const targets = links
    .map((link) => ({
      link,
      heading: document.getElementById(decodeURIComponent(link.hash.slice(1))),
    }))
    .filter((t) => t.heading);
  const scroller = toc.querySelector('nav');
  let current;

  const markCurrent = () => {
    const line = window.innerHeight * 0.25;
    let active = targets[0];
    for (const t of targets) {
      if (t.heading.getBoundingClientRect().top <= line) active = t;
      else break;
    }
    if (active === current) return;
    current?.link.removeAttribute('aria-current');
    current = active;
    if (!current) return;
    current.link.setAttribute('aria-current', 'location');
    // Keep the marked link visible inside the contents list, without moving the page.
    if (WIDE_TOC.matches && scroller.scrollHeight > scroller.clientHeight) {
      const link = current.link.getBoundingClientRect();
      const box = scroller.getBoundingClientRect();
      if (link.top < box.top + 24 || link.bottom > box.bottom - 24) {
        scroller.scrollTop += link.top - box.top - box.height / 3;
      }
    }
  };
  let queued = false;
  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        markCurrent();
      });
    },
    { passive: true }
  );
  markCurrent();

  // On narrow screens, close the list once a section is chosen.
  toc.addEventListener('click', (event) => {
    if (event.target.closest('a') && !WIDE_TOC.matches) toc.open = false;
  });
}

/* ---------- Notes ---------- */

const refs = content ? [...content.querySelectorAll('sup.footnote-ref > a[href^="#fn"]')] : [];

/** The note's content, without its back-links, as a fragment. */
function noteBody(id) {
  const item = document.getElementById(id);
  if (!item) return null;
  const copy = item.cloneNode(true);
  copy.querySelectorAll('.footnote-backref').forEach((a) => a.remove());
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
  const fragment = document.createDocumentFragment();
  fragment.append(...copy.childNodes);
  return fragment;
}

const noteNumber = (ref) => ref.textContent.replace(/[[\]]/g, '');

/* Margin notes */

let margin;
const marginNotes = new Map(); // note id -> aside

function buildMarginNotes() {
  margin = document.createElement('div');
  margin.className = 'sidenotes';
  margin.setAttribute('aria-hidden', 'true');
  for (const ref of refs) {
    const id = ref.hash.slice(1);
    if (marginNotes.has(id)) continue; // a note cited twice sits by its first reference
    const body = noteBody(id);
    if (!body) continue;
    const aside = document.createElement('aside');
    aside.className = 'sidenote';
    const number = document.createElement('span');
    number.className = 'sidenote-number';
    number.textContent = noteNumber(ref);
    aside.append(number, ' ', body);
    aside.dataset.ref = ref.id;
    // Links inside a hidden copy shouldn't be reachable by keyboard.
    aside.querySelectorAll('a, button').forEach((a) => a.setAttribute('tabindex', '-1'));
    marginNotes.set(id, aside);
    margin.append(aside);
  }
  content.append(margin);
}

/** Places each margin note level with its reference, below figures and earlier notes. */
function layoutMarginNotes() {
  if (!margin) return;
  const box = content.getBoundingClientRect();
  const marginLeft = margin.getBoundingClientRect().left;
  // Anything in the text that reaches into the margin column is in the way.
  const obstacles = [...content.children]
    .filter((el) => el !== margin)
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.right > marginLeft + 8 && r.height > 0)
    .map((r) => ({ top: r.top - box.top, bottom: r.bottom - box.top }));
  let floor = 0;
  for (const aside of marginNotes.values()) {
    const ref = document.getElementById(aside.dataset.ref);
    const wanted = ref.getBoundingClientRect().top - box.top - 4;
    aside.hidden = false;
    let top = Math.max(wanted, floor);
    const height = aside.offsetHeight;
    for (const o of obstacles) {
      if (top < o.bottom + 12 && top + height > o.top - 12) top = o.bottom + 12;
    }
    if (top - wanted > MAX_DRIFT) {
      aside.hidden = true;
      continue;
    }
    aside.style.top = `${top}px`;
    floor = top + height + 12;
  }
  // Make room if the last notes run past the end of the text. min-height has
  // no effect when the text is taller, so this settles after one pass.
  content.style.minHeight = `${floor}px`;
}

/** Whether the note is showing in the margin right now. */
const inMargin = (id) => MARGIN_NOTES.matches && marginNotes.get(id)?.hidden === false;

function highlight(id, on) {
  marginNotes.get(id)?.classList.toggle('is-active', on);
}

/* Popups */

let popup;
let popupRef;
let hideTimer;

function closePopup({ returnFocus = false } = {}) {
  if (!popup) return;
  popup.remove();
  popupRef?.setAttribute('aria-expanded', 'false');
  if (returnFocus) popupRef?.focus();
  popup = popupRef = undefined;
}

function openPopup(ref, { focus = false } = {}) {
  if (popupRef === ref) return;
  closePopup();
  const id = ref.hash.slice(1);
  const body = noteBody(id);
  if (!body) return;
  popup = document.createElement('div');
  popup.className = 'note-popup';
  popup.id = 'note-popup';
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', `Note ${noteNumber(ref)}`);
  popup.tabIndex = -1;
  const number = document.createElement('span');
  number.className = 'sidenote-number';
  number.textContent = noteNumber(ref);
  const jump = document.createElement('a');
  jump.className = 'note-popup-jump';
  jump.href = `#${id}`;
  jump.textContent = 'Go to note';
  jump.addEventListener('click', () => closePopup());
  popup.append(number, ' ', body, jump);
  popup.addEventListener('mouseenter', () => clearTimeout(hideTimer));
  popup.addEventListener('mouseleave', () => scheduleHide());
  document.body.append(popup);
  popupRef = ref;
  ref.setAttribute('aria-expanded', 'true');
  ref.setAttribute('aria-controls', 'note-popup');
  positionPopup();
  if (focus) popup.focus();
}

function positionPopup() {
  if (!popup || !popupRef) return;
  const r = popupRef.getBoundingClientRect();
  const width = Math.min(420, document.documentElement.clientWidth - 24);
  popup.style.width = `${width}px`;
  const left = Math.min(
    Math.max(12, r.left + r.width / 2 - width / 2),
    document.documentElement.clientWidth - width - 12
  );
  popup.style.left = `${left + window.scrollX}px`;
  // Open below the number if it fits, otherwise on whichever side has more room.
  const roomBelow = window.innerHeight - r.bottom - 16;
  const roomAbove = r.top - 16;
  popup.style.maxHeight = '';
  const natural = Math.min(popup.offsetHeight, window.innerHeight * 0.5);
  const placeBelow = natural <= roomBelow || roomBelow >= roomAbove;
  popup.style.maxHeight = `${Math.max(120, Math.min(natural, placeBelow ? roomBelow : roomAbove))}px`;
  const top = placeBelow ? r.bottom + 8 : r.top - popup.offsetHeight - 8;
  popup.style.top = `${top + window.scrollY}px`;
}

function scheduleHide() {
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => closePopup(), 250);
}

if (refs.length) {
  buildMarginNotes();
  const relayout = () => {
    if (MARGIN_NOTES.matches) layoutMarginNotes();
    else content.style.minHeight = '';
  };
  relayout();
  MARGIN_NOTES.addEventListener('change', () => {
    closePopup();
    relayout();
  });
  // Images, fonts and the window all change where references fall.
  new ResizeObserver(() => requestAnimationFrame(relayout)).observe(content);
  document.fonts?.ready.then(relayout);

  for (const ref of refs) {
    const id = ref.hash.slice(1);
    ref.setAttribute('aria-haspopup', 'dialog');
    ref.addEventListener('click', (event) => {
      if (inMargin(id)) {
        // A mouse click shows the margin note in place; Enter still jumps to the note.
        if (event.detail > 0) {
          event.preventDefault();
          highlight(id, true);
          setTimeout(() => highlight(id, false), 1500);
        }
        return;
      }
      event.preventDefault();
      if (popupRef === ref) closePopup();
      else openPopup(ref, { focus: event.detail === 0 });
    });
    ref.addEventListener('mouseenter', () => {
      if (inMargin(id)) return highlight(id, true);
      if (!HOVER.matches) return;
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => openPopup(ref), 200);
    });
    ref.addEventListener('mouseleave', () => {
      if (inMargin(id)) return highlight(id, false);
      if (HOVER.matches) scheduleHide();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && popup) closePopup({ returnFocus: true });
  });
  document.addEventListener('click', (event) => {
    if (popup && !popup.contains(event.target) && !event.target.closest('sup.footnote-ref'))
      closePopup();
  });
  window.addEventListener('resize', positionPopup);
}
