"use strict";
// @ts-nocheck
/* FinancIcons — fachada Lucide (stk-pkt-financ-icons.js, v3.0)
   Ícones: Lucide (lucide-static 1.86.0), paths oficiais, viewBox 24, fill none, stroke currentColor,
   stroke-width 2, linecap e linejoin round. Inline, sem CDN: o app é local-first/offline e o sw.js cacheia este arquivo.

   Lucide — ISC License
   Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
   All other copyright (c) for Lucide are held by Lucide Contributors 2022.
   Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is
   hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
   THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES (texto completo: https://lucide.dev/license).

   Uso:  FinancIcons.svg('dumbbell', { size: 24, label: 'Treino', cls: 'extra' })  -> string <svg>
         <i data-icon="dumbbell" data-size="24"></i>                               -> FinancIcons.hydrate()
         FinancIcons.inner('check')                                                -> só os elementos internos (para aninhar em outro <svg viewBox="0 0 24 24">)
   Estado ativo: Lucide não tem versão preenchida; o app usa cor/pílula (CSS), nunca fill.
   Ícone novo: acrescente o nó de lucide-static em ICONS (mantenha a versão fixada acima). */
(function (root) {
    'use strict';
    const ICONS = {
        'arrow-up-down': '<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/>',
        'award': '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
        'basketball': '<path d="M19 4.9 5 19.1"/><path d="M2 12A10 10 0 0012 2"/><path d="M22 12a10 10 0 00-10 10"/><path d="m5 4.9 14 14.2"/><circle cx="12" cy="12" r="10"/>',
        'boxing-glove': '<path d="M12 17h3"/><path d="M5 7a2 2 0 00-2 2v2.5a5.5 5.5 0 004.1 5.32c.501.132.9.554.9 1.072V20a2 2 0 002 2h7a2 2 0 002-2v-2a1 1 0 01.293-.707C20.293 16.293 21 14 21 12V7a5 5 0 00-5-5h-4a5 5 0 00-5 5z"/><path d="M7 7v4"/>',
        'calendar-days': '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M8 13h.01"/><path d="M12 13h.01"/><path d="M16 13h.01"/><path d="M8 17h.01"/><path d="M12 17h.01"/><path d="M16 17h.01"/>',
        'check': '<path d="M20 6 9 17l-5-5"/>',
        'chevron-down': '<path d="m6 9 6 6 6-6"/>',
        'chevron-left': '<path d="m15 18-6-6 6-6"/>',
        'chevron-right': '<path d="m9 18 6-6-6-6"/>',
        'chevron-up': '<path d="m18 15-6-6-6 6"/>',
        'clipboard-list': '<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
        'coffee': '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
        'delete': '<path d="M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/>',
        'download': '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
        'droplet': '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"/>',
        'dumbbell': '<path d="M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z"/><path d="m2.5 21.5 1.4-1.4"/><path d="m20.1 3.9 1.4-1.4"/><path d="M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z"/><path d="m9.6 14.4 4.8-4.8"/>',
        'eye': '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
        'eye-off': '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
        'fingerprint': '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>',
        'flag': '<path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"/>',
        'flame': '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>',
        'flower-2': '<path d="M12 5a3 3 0 1 1 3 3m-3-3a3 3 0 1 0-3 3m3-3v1M9 8a3 3 0 1 0 3 3M9 8h1m5 0a3 3 0 1 1-3 3m3-3h-1m-2 3v-1"/><circle cx="12" cy="8" r="2"/><path d="M12 10v12"/><path d="M12 22c4.2 0 7-1.667 7-5-4.2 0-7 1.667-7 5"/><path d="M12 22c-4.2 0-7-1.667-7-5 4.2 0 7 1.667 7 5"/>',
        'footprints': '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0"/><path d="M16 17h4"/><path d="M4 13h4"/>',
        'goal': '<path d="M12 13V2l8 4-8 4"/><path d="M20.561 10.222a9 9 0 1 1-12.55-5.29"/><path d="M8.002 9.997a5 5 0 1 0 8.9 2.02"/>',
        'heart-handshake': '<path d="M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762"/>',
        'heart-pulse': '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
        'hourglass': '<path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/>',
        'house': '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
        'lightbulb': '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
        'list-checks': '<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/>',
        'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
        'message-square-text': '<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8"/>',
        'minus': '<path d="M5 12h14"/>',
        'moon': '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
        'mountain': '<path d="m8 3 4 8 5-5 5 15H2z"/>',
        'music': '<path d="M21 16V3a1 1 0 0 0-1.28-.96l-10 2.917a1 1 0 0 0-.72.96V19"/><circle cx="18" cy="16" r="3"/><circle cx="6" cy="19" r="3"/>',
        'pencil': '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
        'person-cycling': '<path d="M12 17.5v-2.672a2 2 0 00-.586-1.414l-2.006-2.006a.5.5 0 01.053-.754l3.116-2.337a.5.5 0 01.716.123l1.113 1.67a2 2 0 001.664.89H17"/><circle cx="16" cy="5" r="1" fill="currentColor"/><circle cx="18.5" cy="17.5" r="3.5"/><circle cx="5.5" cy="17.5" r="3.5"/>',
        'person-running': '<path d="M14 21v-3.599a2 2 0 00-.857-1.64l-1.886-1.314a2 2 0 01-.74-2.317L12 8"/><path d="M19 11h-2.173a1 1 0 01-.835-.45L14.904 8.9a2 2 0 00-1.67-.9H9.597a2 2 0 00-1.485.66L6 11"/><path d="M4 19h2.354a2 2 0 001.725-.988l.58-.988"/><circle cx="13" cy="4" r="1" fill="currentColor"/>',
        'person-standing': '<path d="M12 8v6"/><path d="m16 21-.59-1.27A32.6 32.6 0 0012 14a32.6 32.6 0 00-3.41 5.73L8 21"/><path d="M5 6s3.5 2 7 2 7-2 7-2"/><circle cx="12" cy="4" r="1" fill="currentColor"/>',
        'person-swimming': '<path d="m11 10-4 5"/><path d="M2 15q2.5 2 5 0t5 0 5 0 5 0"/><path d="M2 20q2.5 2 5 0t5 0 5 0 5 0"/><path d="M6 4s.17 4.706 5 6c.978.262 2.092.617 2.745 1C16.315 12.507 17 15 17 15"/><circle cx="14.914" cy="6.414" r="1" fill="currentColor"/>',
        'person-walking': '<path d="m17 21-1.774-4.119a2 2 0 00-.694-.85l-2.275-1.584a2 2 0 01-.74-2.317L13 8"/><path d="m6 21 2.429-1.62a2 2 0 00.788-1.031l.442-1.325"/><path d="m7 12 1.16-2.32a2 2 0 011.046-.962l1.436-.575A2 2 0 0111.385 8h2.174a2 2 0 011.897 1.367l.282.847a2 2 0 001.003 1.156L18 12"/><circle cx="14" cy="4" r="1" fill="currentColor"/>',
        'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
        'sandwich': '<path d="m2.37 11.223 8.372-6.777a2 2 0 0 1 2.516 0l8.371 6.777"/><path d="M21 15a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-5.25"/><path d="M3 15a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h9"/><path d="m6.67 15 6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2"/><rect width="20" height="4" x="2" y="11" rx="1"/>',
        'search': '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
        'settings': '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
        'smartphone': '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/><path d="M12 18h.01"/>',
        'soup': '<path d="M11.248 3c.273.1.808.53.747 1.36-.05.83-.938 1.2-.989 2.02-.06.78.333 1.24.727 1.62"/><path d="M16.252 3c.268.1.794.53.745 1.36-.06.83-.923 1.2-.993 2.02-.05.78.338 1.24.725 1.62"/><path d="M19.5 12 22 6"/><path d="M4 12a1 1 0 00-.99 1.133A9 9 0 0012 21a9 9 0 008.99-7.867A1 1 0 0020 12z"/><path d="M6.252 3c.268.1.794.53.745 1.36-.06.83-.923 1.2-.993 2.02-.05.78.338 1.24.735 1.62"/><path d="M7 21h10"/>',
        'star': '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
        'tennis-ball': '<circle cx="12" cy="12" r="10"/><path d="M2 12A10 10 0 0012 2"/><path d="M22 12a10 10 0 00-10 10"/>',
        'timer': '<line x1="10" x2="14" y1="2" y2="2"/><line x1="12" x2="15" y1="14" y2="11"/><circle cx="12" cy="14" r="8"/>',
        'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
        'trophy': '<path d="M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2"/><path d="M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2"/><path d="M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3"/><path d="M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>',
        'utensils': '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>',
        'weight': '<circle cx="12" cy="5" r="3"/><path d="M6.5 8a2 2 0 0 0-1.905 1.46L2.1 18.5A2 2 0 0 0 4 21h16a2 2 0 0 0 1.925-2.54L19.4 9.5A2 2 0 0 0 17.48 8Z"/>',
        'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
        'zap': '<path d="M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z"/>'
    };
    /* Nomes antigos (suítes duotone/solid e Material) -> equivalente Lucide mais próximo. */
    const ALIASES = {
        scale: 'weight', barbell: 'dumbbell', plate: 'weight', kettlebell: 'dumbbell', dumb: 'dumbbell', fitness_center: 'dumbbell',
        'water-shaker': 'droplet', water_drop: 'droplet', restaurant: 'utensils', monitor_weight: 'weight', monitor_heart: 'heart-pulse',
        local_fire_department: 'flame', list_alt: 'clipboard-list', checklist: 'list-checks', home: 'house', bolt: 'zap',
        add: 'plus', remove: 'minus', close: 'x', backspace: 'delete', bedtime: 'moon', hourglass_top: 'hourglass',
        visibility: 'eye', pin_drop: 'map-pin', swap_vert: 'arrow-up-down', calendar_month: 'calendar-days', calendar: 'calendar-days',
        chevron_right: 'chevron-right', chevron_left: 'chevron-left', expand_more: 'chevron-down'
    };
    function escapeAttr(val) {
        return String(val ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }
    function svg(name, opts = {}) {
        if (typeof name !== 'string' || !name)
            return '';
        const key = Object.prototype.hasOwnProperty.call(ALIASES, name) ? ALIASES[name] : name;
        const body = Object.prototype.hasOwnProperty.call(ICONS, key) ? ICONS[key] : '';
        if (!body) {
            if (root.console)
                root.console.warn('[FinancIcons] ícone Lucide ausente: ' + name);
            return '';
        }
        const size = Math.max(8, Math.min(256, Number(opts.size) || 20));
        const stroke = Math.max(0.5, Math.min(4, Number(opts.stroke) || 2));
        const safeCls = opts.cls ? ' ' + escapeAttr(opts.cls) : '';
        const label = opts.label ? ' role="img" aria-label="' + escapeAttr(opts.label) + '"' : ' aria-hidden="true"';
        return '<svg class="fi fi-' + escapeAttr(key) + safeCls + '" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + stroke + '" stroke-linecap="round" stroke-linejoin="round" focusable="false"' + label + '>' + body + '</svg>';
    }
    function inner(name) {
        if (typeof name !== 'string' || !name)
            return '';
        const key = Object.prototype.hasOwnProperty.call(ALIASES, name) ? ALIASES[name] : name;
        return Object.prototype.hasOwnProperty.call(ICONS, key) ? ICONS[key] : '';
    }
    function hydrate(scope = document) {
        if (!scope || !scope.querySelectorAll)
            return;
        scope.querySelectorAll('i[data-icon]').forEach(el => {
            const html = svg(el.dataset.icon, { size: Number(el.dataset.size) || undefined, label: el.getAttribute('aria-label'), cls: el.className });
            if (html)
                el.outerHTML = html;
        });
        initPasswordToggles(scope);
    }
    function initPasswordToggles(scope = document) {
        if (!scope || !scope.querySelectorAll)
            return;
        scope.querySelectorAll('input[type="password"]').forEach(input => {
            if (input.dataset.hasPwToggle || input.closest('.pw-field-wrap') || input.closest('[data-pin-keypad]'))
                return;
            if (input.classList.contains('pin-digit') || input.maxLength === 1)
                return;
            input.dataset.hasPwToggle = 'true';
            const wrap = document.createElement('div');
            wrap.className = 'pw-field-wrap';
            wrap.style.cssText = 'position:relative;display:inline-flex;align-items:center;width:100%;box-sizing:border-box;';
            input.parentNode.insertBefore(wrap, input);
            wrap.appendChild(input);
            input.style.paddingRight = '48px';
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'pw-toggle-btn';
            btn.setAttribute('aria-label', 'Mostrar senha');
            btn.setAttribute('aria-pressed', 'false');
            btn.style.cssText = 'position:absolute;right:0;top:50%;transform:translateY(-50%);background:transparent;border:none;cursor:pointer;min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;color:currentColor;opacity:0.7;z-index:2;line-height:1;transition:opacity 0.2s;';
            btn.innerHTML = svg('eye');
            btn.addEventListener('mouseenter', () => { btn.style.opacity = '1'; });
            btn.addEventListener('mouseleave', () => { btn.style.opacity = '0.7'; });
            btn.addEventListener('click', e => {
                e.preventDefault();
                e.stopPropagation();
                const hidden = input.type === 'password';
                input.type = hidden ? 'text' : 'password';
                btn.innerHTML = svg(hidden ? 'eye-off' : 'eye');
                btn.setAttribute('aria-label', hidden ? 'Ocultar senha' : 'Mostrar senha');
                btn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
            });
            wrap.appendChild(btn);
        });
    }
    root.FinancIcons = { svg, inner, hydrate, names: Object.keys(ICONS), aliases: ALIASES };
    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading')
            document.addEventListener('DOMContentLoaded', () => hydrate());
        else
            hydrate();
    }
})(globalThis);
