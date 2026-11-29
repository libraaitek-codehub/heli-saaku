// Light / dark switch. The choice is remembered on this device; with no
// choice saved, the phone's own setting decides. (An inline line in each
// page's <head> applies it before paint, so there is no flash.)
const root = document.documentElement;
// Sun and moon icons for the switch.
const ICONS = {
  dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
};
// Show the icon for the theme you would switch to.
function paint() {
  const theme = root.dataset.theme === 'light' ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f6faf9' : '#051519');
  for (const b of document.querySelectorAll('[data-theme-toggle]')) {
    b.innerHTML = ICONS[theme];
    b.setAttribute('aria-label', theme === 'light' ? 'Switch to dark background' : 'Switch to white background');
    b.title = b.getAttribute('aria-label');
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-theme-toggle]');
  if (!b) return;
  root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('hs.theme', root.dataset.theme); } catch { /* private mode */ }
  paint();
});
paint();
