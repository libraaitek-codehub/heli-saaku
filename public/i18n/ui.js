// Page language. One setting for the whole page (and the conversation):
// English, ಕನ್ನಡ, हिन्दी or தமிழ். Elements opt in with attributes:
//   data-i18n="key"          -> text
//   data-i18n-ph="key"       -> placeholder
//   data-i18n-aria="key"     -> aria-label (screen readers)
//   <select data-lang-select> -> the language picker
// The choice is remembered on this device; ?lang= in the address wins.
import APP from './strings-app.js';
import HOME from './strings-home.js';

const ALL = { ...APP, ...HOME };
const ORDER = ['en', 'kn', 'hi', 'ta'];
export const LANG_NAMES = { en: 'English', kn: 'ಕನ್ನಡ', hi: 'हिन्दी', ta: 'தமிழ்' };
const KEY = 'hs.lang';

function initialLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (LANG_NAMES[q]) return q;
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (LANG_NAMES[s]) return s; } catch { /* no storage */ }
  const nav = (navigator.language || '').slice(0, 2);
  return LANG_NAMES[nav] ? nav : 'en';
}

let current = initialLang();
try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* fine */ }

export const lang = () => current;

// Look up a text; entries are [en, kn, hi, ta]. Missing language -> English.
export function t(key, vars = {}) {
  const e = ALL[key];
  const s = e ? (e[ORDER.indexOf(current)] || e[0]) : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

export function apply(root = document) {
  document.documentElement.lang = current;
  document.title = `${t('brand')} · ${t('tabTitle')}`;
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of root.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh);
  for (const el of root.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const sel of root.querySelectorAll('[data-lang-select]')) sel.value = current;
}

// Change the page language; pages listen for 'hs:lang' to redraw their own parts.
export function setLang(l) {
  if (!LANG_NAMES[l] || l === current) return;
  current = l;
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* fine */ }
  apply();
  window.dispatchEvent(new CustomEvent('hs:lang', { detail: l }));
}

for (const sel of document.querySelectorAll('[data-lang-select]')) {
  for (const code of ORDER) sel.add(new Option(LANG_NAMES[code], code));
  sel.setAttribute('aria-label', 'Language · ಭಾಷೆ · भाषा · மொழி');
  sel.onchange = () => setLang(sel.value);
}
apply();
