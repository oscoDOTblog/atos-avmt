const svg = {
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  bookmark: '<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21Z"/>',
  prev: '<path d="m15 6-6 6 6 6"/>', next: '<path d="m9 6 6 6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  spark: '<path d="M10 2Q11.5 11 20 12Q11.5 13 10 23Q8.5 13 0 12Q8.5 11 10 2ZM20 0Q20 4 24 5Q20 6 20 10Q19 6 15 5Q19 4 20 0Z"/>',
  filter: '<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2" stroke-width="2.4"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>', full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5"/>',
  reset: '<path d="M3 4v6h6M3.5 10a8.6 8.6 0 1 1 1.3 7"/>',
  play: '<path d="M6 4.8q0-2 2-1l12 7q2 1.2 0 2.4l-12 7q-2 1-2-1Z"/>',
  pause: '<path d="M6 5h3v14H6zm9 0h3v14h-3Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7L12 2Zm0 20V12l9-5M3 7l9 5"/>',
  animate: '<circle cx="12" cy="12" r="9.5"/><path d="m10 8.4 5.7 3.6-5.7 3.6Z" fill="currentColor" stroke-width="1"/>',
  check: '<path d="m4 12 5 5 11-11"/>'
};
export const icon = k => '<svg class="ico ' + (k === 'search' ? 'magnifier' : k) + '" aria-hidden="true" viewBox="0 0 24 24">' + svg[k] + '</svg>';
