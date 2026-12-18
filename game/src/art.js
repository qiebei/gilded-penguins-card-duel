// Inline SVG art — court crest and a distinct penguin portrait per faction/rarity.
// No images, no emoji as card art: every shape is drawn here.

// Faction palettes: body, belly, accent, eye-patch tint.
export const FACTION = {
  Emperor:   { body: '#1b2330', belly: '#F5F0E6', accent: '#E8B84B', glow: '#E8B84B', patch: '#E8963B' },
  Gentoo:    { body: '#14232b', belly: '#EAF4F2', accent: '#3FB7A8', glow: '#3FB7A8', patch: '#F2F2F2' },
  Chinstrap: { body: '#20242c', belly: '#F2EEE4', accent: '#C9CDD6', glow: '#9FB4C7', patch: '#2b2f38' },
  LittleBlue:{ body: '#172a3a', belly: '#E8F0F6', accent: '#5AA9E6', glow: '#5AA9E6', patch: '#2d4a63' },
};

export const RARITY = {
  common:    { frame: '#8a8f99', name: 'Common',    gem: '#c9cdd6' },
  rare:      { frame: '#5AA9E6', name: 'Rare',      gem: '#5AA9E6' },
  epic:      { frame: '#b06be0', name: 'Epic',      gem: '#c07ff0' },
  legendary: { frame: '#E8B84B', name: 'Legendary', gem: '#ffd76a' },
};

// The grand court crest: two emperor penguins flanking a crowned shield.
export function crestSVG(size = 160) {
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true">
    <defs>
      <radialGradient id="crg" cx="50%" cy="38%" r="70%">
        <stop offset="0%" stop-color="#2a2f3c"/><stop offset="100%" stop-color="#0A0A0C"/>
      </radialGradient>
      <linearGradient id="cgold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffe49a"/><stop offset="55%" stop-color="#E8B84B"/><stop offset="100%" stop-color="#9c7320"/>
      </linearGradient>
    </defs>
    <circle cx="100" cy="100" r="96" fill="url(#crg)" stroke="url(#cgold)" stroke-width="3"/>
    <circle cx="100" cy="100" r="86" fill="none" stroke="#E8B84B" stroke-width="1" opacity="0.5"/>
    ${penguinBody(58, 112, 0.62, FACTION.Emperor, -1)}
    ${penguinBody(142, 112, 0.62, FACTION.Emperor, 1)}
    <path d="M100 44 L120 60 L116 150 Q100 168 84 150 L80 60 Z" fill="#141821" stroke="url(#cgold)" stroke-width="2.5"/>
    <path d="M100 58 L112 70 L100 96 L88 70 Z" fill="url(#cgold)"/>
    <circle cx="100" cy="118" r="13" fill="url(#cgold)"/>
    <path d="M100 109 l3.5 7 7.5 0.7 -5.6 5 1.8 7.4 -7.2 -4 -7.2 4 1.8 -7.4 -5.6 -5 7.5 -0.7 Z" fill="#0A0A0C"/>
    <path d="M70 34 l10 10 10 -14 10 14 10 -10 7 20 -74 0 Z" fill="url(#cgold)" transform="translate(0,-2)"/>
    <circle cx="100" cy="30" r="4" fill="#fff6dc"/>
  </svg>`;
}

// A compact penguin body used by the crest; frac scales a 0..1 silhouette into place.
function penguinBody(cx, cy, s, f, dir) {
  return `<g transform="translate(${cx} ${cy}) scale(${s})">
    <ellipse cx="0" cy="18" rx="34" ry="42" fill="${f.body}"/>
    <ellipse cx="${dir * 4}" cy="26" rx="19" ry="28" fill="${f.belly}"/>
    <circle cx="0" cy="-26" r="26" fill="${f.body}"/>
    <path d="M-13 -22 a13 16 0 0 0 26 0 l-4 12 a9 9 0 0 1 -18 0 Z" fill="${f.belly}"/>
    <circle cx="${dir * -8}" cy="-30" r="6.5" fill="#fff"/>
    <circle cx="${dir * 8}" cy="-30" r="6.5" fill="#fff"/>
    <circle cx="${dir * -7}" cy="-29" r="3" fill="#0A0A0C"/>
    <circle cx="${dir * 9}" cy="-29" r="3" fill="#0A0A0C"/>
    <path d="M${dir * -5} -22 l10 3 -10 4 Z" fill="${f.accent}"/>
    <path d="M-20 24 l-10 8 M20 24 l10 8" stroke="${f.accent}" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

// Per-card portrait. `variant` (0..n) nudges the eyes/accent so same-faction cards differ.
export function penguinSVG(faction, rarity, variant = 0, bigKeyword = null) {
  const f = FACTION[faction];
  const r = RARITY[rarity];
  const eyeY = -8 + (variant % 3) * 2;
  const uid = `p${faction}${rarity}${variant}`;
  // Faction headgear drawn over the head.
  const gear = {
    Emperor: `<path d="M34 24 l10 -16 10 16 10 -16 10 16 10 -16 10 16 z" fill="${f.accent}" opacity="0.95"/>
              <circle cx="44" cy="8" r="2.4" fill="#fff6dc"/><circle cx="64" cy="8" r="2.4" fill="#fff6dc"/><circle cx="84" cy="8" r="2.4" fill="#fff6dc"/>`,
    Gentoo: `<path d="M40 26 q24 -22 48 0" fill="none" stroke="${f.accent}" stroke-width="7" stroke-linecap="round"/>
             <path d="M48 30 a8 8 0 0 1 16 0" fill="#fff" opacity="0.85"/>`,
    Chinstrap: `<path d="M38 40 q26 20 52 0" fill="none" stroke="#1a1d24" stroke-width="4"/>
                <path d="M36 24 q28 -20 56 0 l-4 10 q-24 -16 -48 0 z" fill="${f.accent}" opacity="0.9"/>`,
    LittleBlue: `<path d="M38 30 q26 -24 52 0 l-4 8 q-22 -18 -44 0 z" fill="${f.accent}" opacity="0.92"/>`,
  }[faction];
  // A small keyword badge motif woven in (e.g. frost crystal, shield sheen).
  const motif = {
    Frost: `<g opacity="0.8"><path d="M100 96 l0 20 M92 100 l16 12 M108 100 l-16 12" stroke="#bfe9ff" stroke-width="2"/></g>`,
    Guard: `<path d="M20 70 q0 36 0 46" stroke="${f.accent}" stroke-width="3" opacity="0.5" fill="none"/>`,
    Shield:`<circle cx="64" cy="66" r="48" fill="none" stroke="#bfe9ff" stroke-width="2" opacity="0.5"/>`,
    Rush:  `<path d="M14 54 l14 6 -14 6 M8 62 l12 0" stroke="${f.accent}" stroke-width="2.5" opacity="0.7" fill="none"/>`,
  }[bigKeyword] || '';
  return `<svg viewBox="0 0 128 128" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="${uid}" cx="50%" cy="34%" r="80%">
        <stop offset="0%" stop-color="${f.glow}" stop-opacity="0.45"/>
        <stop offset="55%" stop-color="#101620"/><stop offset="100%" stop-color="#0A0A0C"/>
      </radialGradient>
    </defs>
    <rect width="128" height="128" fill="url(#${uid})"/>
    <circle cx="64" cy="20" r="54" fill="${f.glow}" opacity="0.07"/>
    ${motif}
    <g transform="translate(64 78)">
      <ellipse cx="0" cy="22" rx="46" ry="50" fill="${f.body}"/>
      <ellipse cx="0" cy="30" rx="27" ry="38" fill="${f.belly}"/>
      <ellipse cx="-44" cy="6" rx="12" ry="26" fill="${f.body}" transform="rotate(18 -44 6)"/>
      <ellipse cx="44" cy="6" rx="12" ry="26" fill="${f.body}" transform="rotate(-18 44 6)"/>
      <circle cx="0" cy="-34" r="34" fill="${f.body}"/>
      <path d="M-26 -40 a26 26 0 0 1 52 0 l-10 20 a18 18 0 0 1 -32 0 Z" fill="${f.belly}"/>
      <circle cx="${-11}" cy="${eyeY - 34}" r="6" fill="#fff"/>
      <circle cx="${11}" cy="${eyeY - 34}" r="6" fill="#fff"/>
      <circle cx="${-10}" cy="${eyeY - 33}" r="3" fill="#0A0A0C"/>
      <circle cx="${12}" cy="${eyeY - 33}" r="3" fill="#0A0A0C"/>
      <path d="M-9 -24 L9 -24 L0 -12 Z" fill="${f.patch === f.belly ? '#E8963B' : f.accent}"/>
      <path d="M-9 -24 L9 -24 L0 -18 Z" fill="#E8963B"/>
    </g>
    ${gear}
    <rect x="1" y="1" width="126" height="126" fill="none" stroke="${r.frame}" stroke-width="2" opacity="0.5"/>
  </svg>`;
}
