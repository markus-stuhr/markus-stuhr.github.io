// Pizza als SVG. stufe: 0 Teig, 1 Sauce, 2 Käse, 3 Belag, 4 Basilikum
const PUNKTE = [[100, 58], [139, 78], [146, 119], [114, 143], [72, 138], [51, 104], [66, 70], [100, 100]];

function pizzaSVG(sorte = 'margherita', stufe = 4) {
  const an = (n, s) => `<g class="lage${stufe >= n ? ' an' : ''}">${s}</g>`;
  const je = (von, schritt, f) => PUNKTE.filter((_, i) => i % schritt === von).map(([x, y], i) => f(x, y, i * 67)).join('');
  const salami = (x, y) => `<circle cx="${x}" cy="${y}" r="15" fill="#a82318"/><circle cx="${x}" cy="${y}" r="12" fill="#c8402c"/><g fill="#f0a08a"><circle cx="${x - 5}" cy="${y - 3}" r="1.8"/><circle cx="${x + 4}" cy="${y - 5}" r="1.5"/><circle cx="${x + 3}" cy="${y + 5}" r="2"/></g>`;
  const schinken = (x, y, d) => `<rect x="${x - 13}" y="${y - 9}" width="26" height="18" rx="5" fill="#f08f8f" stroke="#fbd0cb" stroke-width="3" transform="rotate(${d + 20} ${x} ${y})"/>`;
  const pilz = (x, y, d) => `<g transform="translate(${x} ${y}) rotate(${d - 20})"><path d="M-13 1C-13-15 13-15 13 1 13 6 5 5 4 4L4 11Q0 14-4 11L-4 4C-5 5-13 6-13 1Z" fill="#f7ecd8" stroke="#9a7350" stroke-width="2.5"/></g>`;
  const paprika = (x, y, d) => `<path d="M-13 5A13 13 0 0 1 13 5" fill="none" stroke="${d % 2 ? '#3f9b3a' : '#f28c1b'}" stroke-width="6" stroke-linecap="round" transform="translate(${x} ${y}) rotate(${d})"/>`;
  const zwiebel = (x, y) => `<g fill="none" stroke="#a04684" stroke-width="2.6"><circle cx="${x}" cy="${y}" r="12"/><circle cx="${x}" cy="${y}" r="7"/></g>`;
  const thun = (x, y, d) => `<path d="M-13 4Q-10-9 2-8 14-6 12 4 4 11-13 4Z" fill="#c99a80" stroke="#a87560" stroke-width="2" transform="translate(${x} ${y}) rotate(${d})"/>`;
  const ananas = (x, y, d) => `<path d="M-13 7L-7-9H7L13 7Q0 13-13 7Z" fill="#ffd21f" stroke="#e5a400" stroke-width="2.5" transform="translate(${x} ${y}) rotate(${d})"/>`;
  const belag = {
    margherita: '',
    salami: je(0, 1, salami),
    schinken: je(0, 2, schinken) + je(1, 2, pilz),
    thunfisch: je(0, 2, thun) + je(1, 2, zwiebel),
    gemuese: je(0, 3, paprika) + je(1, 3, pilz) + je(2, 3, zwiebel),
    hawaii: je(0, 2, schinken) + je(1, 2, ananas),
  }[sorte];
  const blatt = (x, y, d) => `<g transform="translate(${x} ${y}) rotate(${d})"><path d="M0-14C11-8 10 8 0 14-10 8-11-8 0-14Z" fill="#2f8f3e"/><path d="M0-10V10" stroke="#8fce7f" stroke-width="1.6"/></g>`;
  return `<svg class="pizza" viewBox="0 0 200 200" aria-hidden="true">
<circle cx="100" cy="100" r="95" fill="#c97a2b"/><circle cx="100" cy="98" r="92" fill="#eeb35c"/>
<g fill="#c97a2b" opacity=".75"><ellipse cx="38" cy="46" rx="9" ry="5" transform="rotate(-45 38 46)"/><ellipse cx="172" cy="68" rx="8" ry="4.500" transform="rotate(65 172 68)"/><ellipse cx="136" cy="174" rx="10" ry="5" transform="rotate(-25 136 174)"/><ellipse cx="25" cy="128" rx="7" ry="4" transform="rotate(70 25 128)"/></g>
<circle cx="100" cy="99" r="77" fill="#f8dfa9"/>
${an(1, '<circle cx="100" cy="99" r="74" fill="#d8371e"/>')}
${an(2, '<g fill="#ffe7a8"><path d="M52 66Q70 38 104 40 140 42 152 70 166 96 150 124 138 152 104 156 66 158 48 130 34 96 52 66Z"/></g><g fill="#d8371e"><ellipse cx="84" cy="84" rx="13" ry="8"/><ellipse cx="124" cy="104" rx="9" ry="13"/><ellipse cx="88" cy="122" rx="12" ry="7"/><ellipse cx="122" cy="62" rx="9" ry="6"/></g><g fill="#fff6d8"><ellipse cx="70" cy="104" rx="11" ry="7"/><ellipse cx="106" cy="76" rx="10" ry="6"/><ellipse cx="112" cy="134" rx="11" ry="6"/></g>')}
${an(3, belag)}
${an(4, blatt(84, 78, 35) + blatt(122, 98, -50) + blatt(88, 126, 110))}
</svg>`;
}
