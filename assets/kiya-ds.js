/*! KIYA Design System — comportements communs (v2)
 * Icônes : tracés au style Lucide (ISC License, © Lucide Contributors ; portions © Cole Bemis, MIT).
 *
 * Utilisation :
 *   <i data-k-icon="package"></i>            → icône SVG
 *   data-k-open="id" / data-k-close          → panneau du bas ou fenêtre
 *   .k-segmented / .k-chips[data-k-single]   → sélection exclusive (aria-pressed)
 *   .k-chip (hors data-k-single)             → bascule
 *   .k-otp                                    → saisie OTP 6 cases (avance, retour, collage)
 *   KiyaDS.toast("Message", { type, action, region })
 */
(() => {
  'use strict';

  const I = {
    'home': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'package': '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="m7.5 4.27 9 5.15"/>',
    'package-plus': '<path d="M16 16h6"/><path d="M19 13v6"/><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"/><path d="m7.5 4.27 9 5.15"/><path d="M3.29 7 12 12l8.71-5"/><path d="M12 22V12"/>',
    'package-check': '<path d="m16 16 2 2 4-4"/><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"/><path d="m7.5 4.27 9 5.15"/><path d="M3.29 7 12 12l8.71-5"/><path d="M12 22V12"/>',
    'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
    'map': '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
    'navigation': '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    'locate': '<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',
    'bell': '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    'search': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    'check': '<path d="M20 6 9 17l-5-5"/>',
    'circle-check': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    'circle-alert': '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
    'circle-x': '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    'triangle-alert': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    'clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    'wifi-off': '<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
    'wifi': '<path d="M12 20h.01"/><path d="M2 8.82a15 15 0 0 1 20 0"/><path d="M5 12.859a10 10 0 0 1 14 0"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/>',
    'refresh-cw': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    'camera': '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    'camera-off': '<line x1="2" x2="22" y1="2" y2="22"/><path d="M7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16"/><path d="M9.5 4h5L17 7h3a2 2 0 0 1 2 2v7.5"/><path d="M14.121 15.121A3 3 0 1 1 9.88 10.88"/>',
    'star': '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    'corner-up-left': '<path d="M20 20v-7a4 4 0 0 0-4-4H4"/><path d="M9 14 4 9l5-5"/>',
    'corner-up-right': '<path d="m15 14 5-5-5-5"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    siren: '<path d="M7 18v-6a5 5 0 1 1 10 0v6"/><path d="M5 21a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1z"/><path d="M21 12h1"/><path d="M18.5 4.5 18 5"/><path d="M2 12h1"/><path d="M12 2v1"/><path d="m4.929 4.929.707.707"/><path d="M12 12v6"/>',
    'user-plus': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',
    'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    'arrow-up-right': '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
    'minus': '<path d="M5 12h14"/>',
    'bike': '<circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="15" cy="5" r="1"/><path d="M12 17.5V14l-3-3 4-3 2 3h2"/>',
    'zap': '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    'qr-code': '<rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M3 12h.01"/><path d="M12 3h.01"/><path d="M12 16v.01"/><path d="M16 12h1"/><path d="M21 12v.01"/><path d="M12 21v-1"/>',
    'scan-line': '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
    'phone': '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
    'message-circle': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    'calendar': '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
    'filter': '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/>',
    'sliders': '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    'download': '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    'wallet': '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    'banknote': '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
    'smartphone': '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
    'receipt': '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    'file-text': '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    'chart-column': '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    'settings': '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    'store': '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>',
    'clipboard-list': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    'list': '<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
    'inbox': '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    'route': '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
    'radio': '<path d="M16.247 7.761a6 6 0 0 1 0 8.478"/><path d="M19.075 4.933a10 10 0 0 1 0 14.134"/><path d="M4.925 19.067a10 10 0 0 1 0-14.134"/><path d="M7.753 16.239a6 6 0 0 1 0-8.478"/><circle cx="12" cy="12" r="2"/>',
    'key-round': '<path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/>',
    'log-out': '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
    'help-circle': '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    'more-vertical': '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    'flashlight': '<path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z"/><line x1="6" x2="18" y1="6" y2="6"/><line x1="12" x2="12" y1="12" y2="12"/>',
    'image': '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    'trending-up': '<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
    'trending-down': '<path d="M16 17h6v-6"/><path d="m22 17-8.5-8.5-5 5L2 7"/>',
    'history': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
    'layers': '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
    'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
    'palette': '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>',
    'type': '<path d="M12 4v16"/><path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2"/><path d="M9 20h6"/>',
    'mouse-pointer-click': '<path d="M14 4.1 12 6"/><path d="m5.1 8-2.9-.8"/><path d="m6 12-1.9 2"/><path d="M7.2 2.2 8 5.1"/><path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z"/>',
    'text-cursor-input': '<path d="M12 20h-1a2 2 0 0 1-2-2 2 2 0 0 1-2 2H6"/><path d="M13 8h7a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-7"/><path d="M5 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h1"/><path d="M6 4h1a2 2 0 0 1 2 2 2 2 0 0 1 2-2h1"/><path d="M9 6v12"/>',
    'tag': '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    'panels-top-left': '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>',
    'table': '<path d="M12 3v18"/><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/>',
    'sparkles': '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>',
    'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>'
  };

  const NS = 'http://www.w3.org/2000/svg';

  function icon(name, cls) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('class', ('k-icon ' + (cls || '')).trim());
    svg.innerHTML = I[name] || I['circle-alert'];
    return svg;
  }

  function renderIcons(root) {
    (root || document).querySelectorAll('[data-k-icon]').forEach((el) => {
      if (el.tagName.toLowerCase() === 'svg') return;
      const svg = icon(el.getAttribute('data-k-icon'), el.getAttribute('class'));
      if (el.hasAttribute('style')) svg.setAttribute('style', el.getAttribute('style'));
      el.replaceWith(svg);
    });
    (root || document).querySelectorAll('[data-k-star]').forEach((el) => {
      const svg = icon('star');
      svg.removeAttribute('class');
      el.replaceWith(svg);
    });
  }

  /* ---------- Panneaux du bas et fenêtres ---------- */
  let lastFocus = null;

  function scrimFor(panel) {
    const id = panel.id + '-scrim';
    let scrim = document.getElementById(id);
    if (!scrim) {
      scrim = document.createElement('div');
      scrim.id = id;
      scrim.className = 'k-scrim' + (panel.classList.contains('k-sheet--local') || panel.classList.contains('k-modal--local') ? ' k-scrim--local' : '');
      scrim.hidden = true;
      scrim.addEventListener('click', () => close(panel));
      panel.parentNode.insertBefore(scrim, panel);
    }
    return scrim;
  }

  function open(panel) {
    if (typeof panel === 'string') panel = document.getElementById(panel);
    if (!panel) return;
    lastFocus = document.activeElement;
    const scrim = scrimFor(panel);
    scrim.hidden = false;
    panel.hidden = false;
    panel.setAttribute('aria-modal', 'true');
    if (!panel.getAttribute('role')) panel.setAttribute('role', 'dialog');
    requestAnimationFrame(() => {
      scrim.classList.add('is-open');
      panel.classList.add('is-open');
      const f = panel.querySelector('[autofocus], button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (f) f.focus({ preventScroll: true });
    });
  }

  function close(panel) {
    if (typeof panel === 'string') panel = document.getElementById(panel);
    if (!panel || panel.hidden) return;
    const scrim = scrimFor(panel);
    if (!panel.classList.contains('is-open')) {
      // ouverture interrompue avant l'animation (onglet en arrière-plan) : on masque tout de suite
      scrim.hidden = true; panel.hidden = true; scrim.classList.remove('is-open');
      return;
    }
    panel.classList.remove('is-open');
    scrim.classList.remove('is-open');
    setTimeout(() => { scrim.hidden = true; panel.hidden = true; }, 220);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-k-open]');
    if (opener) { e.preventDefault(); open(opener.getAttribute('data-k-open')); return; }
    const closer = e.target.closest('[data-k-close]');
    if (closer) { e.preventDefault(); close(closer.closest('.k-sheet, .k-modal, .k-drawer')); return; }

    const seg = e.target.closest('.k-segmented button, [data-k-single] > button, [data-k-single] > .k-choice');
    if (seg) {
      seg.parentElement.querySelectorAll(':scope > button, :scope > .k-choice').forEach((b) => {
        const attr = b.getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-pressed';
        b.setAttribute(attr, String(b === seg));
      });
      seg.dispatchEvent(new CustomEvent('k-select', { bubbles: true, detail: { value: seg.value || seg.dataset.value || seg.textContent.trim() } }));
      return;
    }
    const chip = e.target.closest('.k-chip[aria-pressed]');
    if (chip) chip.setAttribute('aria-pressed', String(chip.getAttribute('aria-pressed') !== 'true'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const opened = document.querySelectorAll('.k-sheet.is-open, .k-modal.is-open, .k-drawer.is-open');
    if (opened.length) close(opened[opened.length - 1]);
  });

  /* ---------- OTP ---------- */
  function initOtp(root) {
    (root || document).querySelectorAll('.k-otp:not([data-k-ready])').forEach((box) => {
      box.setAttribute('data-k-ready', '');
      const inputs = [...box.querySelectorAll('input')];
      inputs.forEach((inp, i) => {
        inp.setAttribute('inputmode', 'numeric');
        inp.removeAttribute('maxlength'); // la répartition des chiffres est gérée ci-dessous
        inp.setAttribute('autocomplete', i === 0 ? 'one-time-code' : 'off');
        if (!inp.placeholder) inp.placeholder = ' ';
        inp.addEventListener('input', () => {
          box.classList.remove('k-otp--error', 'k-otp--success');
          const digits = inp.value.replace(/\D/g, '');
          if (digits.length > 1) {
            // Saisie automatique (SMS) ou frappe rapide : on répartit les chiffres
            digits.slice(0, inputs.length - i).split('').forEach((c, k) => { inputs[i + k].value = c; });
            (inputs[Math.min(i + digits.length, inputs.length - 1)]).focus();
          } else {
            inp.value = digits;
            if (inp.value && inputs[i + 1]) inputs[i + 1].focus();
          }
          if (inputs.every((x) => x.value)) box.dispatchEvent(new CustomEvent('k-complete', { bubbles: true, detail: { code: inputs.map((x) => x.value).join('') } }));
        });
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace' && !inp.value && inputs[i - 1]) { inputs[i - 1].focus(); inputs[i - 1].value = ''; }
          if (e.key === 'ArrowLeft' && inputs[i - 1]) inputs[i - 1].focus();
          if (e.key === 'ArrowRight' && inputs[i + 1]) inputs[i + 1].focus();
        });
        inp.addEventListener('paste', (e) => {
          const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, inputs.length);
          if (!d) return;
          e.preventDefault();
          d.split('').forEach((c, k) => { if (inputs[k]) inputs[k].value = c; });
          (inputs[d.length] || inputs[inputs.length - 1]).focus();
          inputs[inputs.length - 1].dispatchEvent(new Event('input'));
        });
      });
    });
  }

  /* ---------- Messages temporaires ---------- */
  const TOAST_ICON = { info: 'info', success: 'circle-check', error: 'circle-alert', offline: 'wifi-off' };

  function toast(message, opts) {
    opts = opts || {};
    const host = document.querySelector('.k-device__screen');
    let region = opts.region ? document.querySelector(opts.region) : document.querySelector(host ? '.k-device__screen > .k-toast-region' : '.k-toast-region:not(.k-toast-region--local)');
    if (!region) {
      region = document.createElement('div');
      region.className = 'k-toast-region' + (host ? ' k-toast-region--local' : '');
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      (host || document.body).appendChild(region);
    }
    const type = opts.type || 'info';
    const el = document.createElement('div');
    el.className = 'k-toast k-toast--' + type;
    el.appendChild(icon(TOAST_ICON[type] || 'info'));
    const span = document.createElement('span');
    span.textContent = message;
    el.appendChild(span);
    if (opts.action) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'k-toast__action';
      b.textContent = opts.action;
      b.addEventListener('click', () => { if (opts.onAction) opts.onAction(); dismiss(); });
      el.appendChild(b);
    }
    region.appendChild(el);
    function dismiss() { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 160); }
    setTimeout(dismiss, opts.duration || 3600);
    return dismiss;
  }

  /* ---------- Fond de carte stylisé ----------
     <div class="k-map" data-k-map data-k-route="18,78 30,62 52,60 64,38 82,30" data-k-progress="0.55">
     Coordonnées en % de la carte. data-k-progress : part de l'itinéraire déjà parcourue. */
  function drawMap(el) {
    if (el.querySelector(':scope > .k-map__svg')) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'k-map__svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const nss = 'vector-effect="non-scaling-stroke"';
    let s = '';
    // Lagune et océan
    s += '<path d="M0 88 C 20 84, 38 92, 60 90 S 90 86, 100 90 L100 100 L0 100Z" fill="#D7E6EF"/>';
    s += '<path d="M72 0 C 70 18, 78 30, 74 46 C 71 58, 80 66, 78 80 L 84 86 C 88 66, 80 58, 83 44 C 86 28, 80 16, 82 0Z" fill="#DCE9F1"/>';
    // Îlots / parcs
    s += '<rect x="8" y="10" width="14" height="12" rx="2" fill="#E3EBDD"/>';
    s += '<rect x="44" y="70" width="12" height="9" rx="2" fill="#E3EBDD"/>';
    s += '<circle cx="58" cy="22" r="5" fill="#E3EBDD"/>';
    // Rues secondaires
    const minor = [
      'M0 30 L100 26', 'M0 52 L70 50', 'M0 70 L100 72', 'M0 14 L70 10',
      'M14 0 L18 100', 'M34 0 L30 100', 'M50 0 L54 88', 'M64 0 L62 88', 'M90 0 L92 88'
    ];
    minor.forEach((d) => { s += `<path d="${d}" stroke="#FFFFFF" stroke-width="5" fill="none" ${nss}/>`; });
    // Axes principaux
    const major = ['M0 40 C 30 42, 60 34, 100 38', 'M24 0 C 22 40, 40 70, 38 100'];
    major.forEach((d) => {
      s += `<path d="${d}" stroke="#E4E1DC" stroke-width="11" fill="none" stroke-linecap="round" ${nss}/>`;
      s += `<path d="${d}" stroke="#FFFFFF" stroke-width="8" fill="none" stroke-linecap="round" ${nss}/>`;
    });
    // Itinéraire
    const route = el.getAttribute('data-k-route');
    if (route) {
      const pts = route.trim().split(/\s+/).map((p) => p.split(',').map(Number));
      const toD = (arr) => 'M' + arr.map((p) => p.join(' ')).join(' L');
      const progress = Math.max(0, Math.min(1, parseFloat(el.getAttribute('data-k-progress') || '0')));
      // Coupe l'itinéraire à la part parcourue (longueurs calculées dans l'espace de la carte)
      const seg = pts.slice(1).map((p, k) => Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]));
      let left = seg.reduce((a, b) => a + b, 0) * progress;
      const done = [pts[0]];
      let rest = [];
      for (let k = 0; k < seg.length; k++) {
        if (left >= seg[k]) { left -= seg[k]; done.push(pts[k + 1]); continue; }
        const t = seg[k] ? left / seg[k] : 0;
        const cut = [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t];
        done.push(cut);
        rest = [cut].concat(pts.slice(k + 1));
        break;
      }
      el.style.setProperty('--k-cut-x', done[done.length - 1][0] + '%');
      el.style.setProperty('--k-cut-y', done[done.length - 1][1] + '%');
      s += `<path d="${toD(pts)}" stroke="#FFFFFF" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round" ${nss}/>`;
      if (rest.length > 1) s += `<path d="${toD(rest)}" stroke="#F04E01" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 8" ${nss}/>`;
      if (done.length > 1 && progress > 0) s += `<path d="${toD(done)}" stroke="#F04E01" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" ${nss}/>`;
    }
    svg.innerHTML = s;
    el.prepend(svg);
  }

  /* Heure locale (Africa/Porto-Novo) dans [data-k-clock] */
  const clockFormat = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Porto-Novo' });
  function tickClock() {
    document.querySelectorAll('[data-k-clock]').forEach((el) => { el.textContent = clockFormat.format(new Date()); });
  }
  setInterval(tickClock, 30000);

  function init(root) {
    tickClock();
    renderIcons(root);
    initOtp(root);
    (root || document).querySelectorAll('.k-map[data-k-map]').forEach(drawMap);
  }

  /* Maquette Pixel 8 : le téléphone garde sa taille réelle (412 × 915 px d'écran)
     et est réduit en entier quand la fenêtre est trop petite. */
  function fitDevice() {
    const page = document.body && document.body.classList.contains('k-device-page');
    if (!page) return;
    const z = innerWidth < 576 ? 1 : Math.min(1, (innerHeight - 56) / 933, (innerWidth - 40) / 430);
    document.documentElement.style.setProperty('--k-device-zoom', String(Math.max(.5, Math.round(z * 1000) / 1000)));
  }
  fitDevice();
  addEventListener('resize', fitDevice);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fitDevice);

  window.KiyaDS = { icon, renderIcons, open, close, toast, init, drawMap, icons: Object.keys(I) };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
})();
