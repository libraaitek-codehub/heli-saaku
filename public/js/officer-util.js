// Small shared pieces of the officer dashboard.

// Problem types as the officer reads them.
export const ISSUE = { pothole: 'Pothole', garbage: 'Garbage', streetlight: 'Streetlight', drain: 'Drain', water: 'Water supply', tree: 'Fallen tree', dog: 'Stray dogs', wire: 'Live wire', manhole: 'Open manhole', other: 'Other' };

// Make text safe to put inside HTML: everything from citizens is escaped.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
