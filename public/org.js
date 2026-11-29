// "Provided by" bar: the deploying department's own name and logo.
// Source, in order: the embedding website (embed.js passes ?org=&logo= inside
// the widget), then the server's ORG_NAME / ORG_LOGO_URL settings. With
// neither set (the default), nothing is shown: the prototype never presents
// itself as an official government site, and it ships no government emblem.
const params = new URLSearchParams(location.search);
// Inside the widget, the host website's settings come in the address.
const embedded = params.get('embed') === '1';

// Only http(s) or same-site logo addresses; anything else is dropped.
function safeUrl(v) {
  try {
    const u = new URL(v, location.href);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.href.length <= 400 ? u.href : '';
  } catch { return ''; }
}

// Fill every [data-org-bar] on the page with the name and logo (or hide it).
function render(org) {
  const name = (org?.name || '').replace(/[<>]/g, '').slice(0, 60);
  const logo = org?.logo ? safeUrl(org.logo) : '';
  if (!name && !logo) return;
  for (const bar of document.querySelectorAll('[data-org-bar]')) {
    bar.textContent = '';
    if (logo) {
      const img = document.createElement('img');
      img.src = logo;
      img.alt = name ? `${name} logo` : 'Logo';
      img.referrerPolicy = 'no-referrer';
      img.onerror = () => img.remove();
      bar.append(img);
    }
    const text = document.createElement('span');
    text.innerHTML = name ? 'Provided by <b></b>' : '';
    if (name) text.querySelector('b').textContent = name;
    bar.append(text);
    bar.hidden = false;
  }
}

if (embedded && (params.get('org') || params.get('logo'))) {
  render({ name: params.get('org'), logo: params.get('logo') });
} else {
  fetch('/api/config').then((r) => r.json()).then((c) => render(c.org)).catch(() => {});
}
