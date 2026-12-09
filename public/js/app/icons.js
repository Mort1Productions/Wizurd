const paths = {
  camp:'<path d="M3 12 12 4l9 8M6 10v11h12V10M10 21v-6h4v6"/>',
  swords:'<path d="m4 3 5 1 11 12-4 4L4 8 3 3m12 1 5-1 1 5-5 5M3 21l5-5m8-8 5-5M3 16l5 5m8-18 5 5"/>',
  chest:'<path d="M4 10h16v10H4zm0 0V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M3 12h18m-10-1h2v4h-2z"/>',
  crown:'<path d="m3 7 4 4 5-7 5 7 4-4-2 13H5zm3 9h12"/>',
  heart:'<path d="M20 5c-3-3-7 0-8 2-1-2-5-5-8-2-5 5 3 12 8 16 5-4 13-11 8-16Z"/>',
  spark:'<path d="m13 2-8 12h6l-1 8 9-13h-6z"/>',
  shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/>',
  boot:'<path d="M6 3h8v9l6 3v5H4v-6l2-3zm1 4h7M4 17h16"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>',
  sound:'<path d="m4 10 4 0 6-5v14l-6-5H4zm14-2a7 7 0 0 1 0 8m2-11a11 11 0 0 1 0 14"/>',
  mute:'<path d="m4 10 4 0 6-5v14l-6-5H4zm13 0 5 5m0-5-5 5"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  moon:'<path d="M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  play:'<path d="m8 4 12 8-12 8z"/>',
  pause:'<path d="M7 4h3v16H7zm7 0h3v16h-3z"/>',
  star:'<path d="m12 2 3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>'
};
export function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.spark}</svg>`;
}
