/* =====================================================================
 *  ARAYÜZ — SVG SİMGELERİ
 * ===================================================================== */
((H404) => {
  'use strict';

  const ICON = {
    play:   '<svg class="i" viewBox="0 0 24 24" style="fill:currentColor;stroke:none"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
    scan:   '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
    lock:   '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    tree:   '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="2.2"/><circle cx="19" cy="6" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M7.2 12H11l3-6h2.8M11 12l3 6h2.8"/></svg>',
    back:   '<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
    sndOn:  '<svg class="i" viewBox="0 0 24 24"><path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    sndOff: '<svg class="i" viewBox="0 0 24 24"><path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M17 10l4 4M21 10l-4 4"/></svg>',
    full:   '<svg class="i" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    unfull: '<svg class="i" viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
    grid:   '<svg class="i" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/></svg>',
    check:  '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    trash:  '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    gear:   '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/><circle cx="12" cy="12" r="6.4"/></svg>',
    reset:  '<svg class="i" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg>',
    // Bellek ağacı: Mikrokod çipi ve dal simgeleri
    mk:     '<svg class="i" viewBox="0 0 24 24"><rect x="6.5" y="6.5" width="11" height="11" rx="1.6"/><path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3"/><path d="M12 9.2l2.8 2.8-2.8 2.8-2.8-2.8z" fill="currentColor"/></svg>',
    chip:   '<svg class="i" viewBox="0 0 24 24"><rect x="5.5" y="5.5" width="13" height="13" rx="1.5"/><rect x="9" y="9" width="6" height="6" rx=".8"/><path d="M9 2.5v3M12 2.5v3M15 2.5v3M9 18.5v3M12 18.5v3M15 18.5v3M2.5 9h3M2.5 12h3M2.5 15h3M18.5 9h3M18.5 12h3M18.5 15h3"/></svg>',
    dimm:   '<svg class="i" viewBox="0 0 24 24"><path d="M2.5 7.5h19v8h-8.2v1.6h-2.6v-1.6H2.5z"/><rect x="4.6" y="9.4" width="3" height="4" rx=".4"/><rect x="10.5" y="9.4" width="3" height="4" rx=".4"/><rect x="16.4" y="9.4" width="3" height="4" rx=".4"/><path d="M4.5 18v2M7.5 18v2M16.5 18v2M19.5 18v2"/></svg>',
    zip:    '<svg class="i" viewBox="0 0 24 24"><path d="M3.5 3.5l6 6M9.5 4.5v5h-5M20.5 20.5l-6-6M14.5 19.5v-5h5M20.5 3.5l-6 6M14.5 4.5v5h5M3.5 20.5l6-6M9.5 19.5v-5h-5"/></svg>',
    shield: '<svg class="i" viewBox="0 0 24 24"><path d="M12 2.8l7.5 3v5.6c0 4.6-3.2 8.2-7.5 9.8-4.3-1.6-7.5-5.2-7.5-9.8V5.8z"/><path d="M8.4 12.2l2.6 2.6 4.8-5"/></svg>',
    gc:     '<svg class="i" viewBox="0 0 24 24"><path d="M19.3 9.5A7.8 7.8 0 0 0 5.8 6.6"/><path d="M4.7 14.5a7.8 7.8 0 0 0 13.5 2.9"/><path d="M5.2 3.4l.6 3.4 3.4-.5M18.8 20.6l-.6-3.4-3.4.5"/><path d="M9.5 12h5"/></svg>',
  };

  H404.ui.ICON = ICON;
})(window.H404);
