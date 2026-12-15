export function accessMarkSvg(size = 30, loading = false) {
  return `<svg class="aforo-access-mark${loading ? ' is-loading' : ''}" width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
    <path d="M10 21V13a3 3 0 0 1 3-3h8M43 10h8a3 3 0 0 1 3 3v8M54 43v8a3 3 0 0 1-3 3h-8M21 54h-8a3 3 0 0 1-3-3v-8" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <rect class="bar bar-1" x="18" y="27" width="4" height="10" rx="2" fill="currentColor"/>
    <rect class="bar bar-2" x="24" y="21" width="4" height="22" rx="2" fill="currentColor"/>
    <rect class="bar bar-3" x="30" y="17" width="4" height="30" rx="2" fill="currentColor"/>
    <rect class="bar bar-4" x="36" y="22" width="4" height="20" rx="2" fill="currentColor"/>
    <rect class="bar bar-5" x="42" y="28" width="4" height="8" rx="2" fill="currentColor"/>
  </svg>`;
}

export function accessHorizontalLogoHtml(size = 30) {
  return `<span class="aforo-access-lockup">${accessMarkSvg(size)}<span class="aforo-access-words"><strong class="aforo-access-name">aforo</strong><span class="aforo-access-sub">ACCESS</span></span></span>`;
}
