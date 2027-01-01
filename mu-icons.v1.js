/* ---------------------------------------------------------------------------
   Unit screen icon layer.
   Every icon on the unit screen comes from this one file, and each is emitted
   inside its own element with a class (gi + gi-<key>), so swapping the whole
   set for another one (renders, images, an icon font) is a change to this file
   alone: replace the map below, or point .gi-<key> at an image in CSS.
   The screen's markup never carries a path of its own.
   --------------------------------------------------------------------------- */

const MU_ICONS = {
  members: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
  flag: '<path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5"/>',
  helmet: '<path d="M4 15a8 8 0 0 1 16 0M2 15h20M7 15v3M17 15v3"/>',
  coin: '<ellipse cx="12" cy="7" rx="8" ry="3"/><path d="M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  paper: '<path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7"/>',
  swords: '<path d="M4 4l11 11M20 4L9 15M13 17l4-4M11 17l-4-4M16 16l4 4M8 16l-4 4"/>',
  heart: '<path d="M12 20S3 14.5 3 8.8C3 6 5 4 7.6 4c2 0 3.5 1.1 4.4 2.7C12.9 5.1 14.4 4 16.4 4 19 4 21 6 21 8.8 21 14.5 12 20 12 20z"/>',
  shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
  redo: '<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>',
  exit: '<path d="M10 4H4v16h6M9 12h11M16 8l4 4-4 4"/>'
};
const muIcon = (k) => `<span class="gi gi-${k}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${MU_ICONS[k] || ''}</svg></span>`;
