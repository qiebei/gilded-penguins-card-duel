// Bootstrap: title screen, difficulty select, and screenshot staging (?shot=title|play|win|lose).
// Hands the live game off to ui.js; staged shots build a real mid-game/end state and render the
// actual table UI (no mockups).
import { createGame, startTurn } from './engine.js';
import { CARDS } from './cards.js';
import { crestSVG, penguinSVG, RARITY } from './art.js';
import { startTable, bindInput } from './ui.js';
import { setMuted } from './audio.js';

const GLYPH = { Emperor: '♛', Gentoo: '✦', Chinstrap: '❖', LittleBlue: '❄' };
const FNAME = { Emperor: 'Emperor', Gentoo: 'Gentoo', Chinstrap: 'Chinstrap', LittleBlue: 'Little Blue' };
function esc(str) { return String(str).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// Static (non-interactive) card face, reused by the title fan and the card showcase shot.
function cardFace(id, cls = '', style = '') {
  const c = CARDS[id];
  const art = penguinSVG(c.faction, c.rarity, c.variant, c.keywordArt || (c.keywords && c.keywords[0]) || null);
  return `
    <div class="card faction-${c.faction} rarity-${c.rarity} type-${c.type} playable ${cls}" style="${style}">
      <div class="c-cost">${c.cost}</div>
      <div class="c-art">${art}</div>
      <div class="c-banner"><span class="c-glyph">${GLYPH[c.faction]}</span><span class="c-name">${esc(c.name)}</span></div>
      <div class="c-suit">${FNAME[c.faction]} · ${RARITY[c.rarity].name}</div>
      <div class="c-text">${esc(c.text)}</div>
      ${c.type === 'unit' ? `<div class="c-atk">${c.atk}</div><div class="c-hp">${c.hp}</div>` : `<div class="c-spell">✶</div>`}
    </div>`;
}

const app = document.getElementById('app');
const fx = document.getElementById('fx');
bindInput(app, fx);

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const SEED = seedParam !== null && seedParam !== '' ? (parseInt(seedParam, 10) >>> 0) : (Math.floor(Math.random() * 1e9) >>> 0);
const SHOT = params.get('shot');

let difficulty = 'normal';

// ---------- title ----------

function showTitle() {
  const fanIds = ['tundra_colossus', 'gentoo_raider', 'empress_aurelia', 'frost_nova', 'emperor_knight'];
  const midF = (fanIds.length - 1) / 2;
  const fan = fanIds.map((id, i) => {
    const off = i - midF;
    const rot = off * 12;
    const tx = off * 86;
    const ty = Math.abs(off) * 30 - 10;
    const scale = i === 2 ? 1.18 : 1.0;
    const z = 10 - Math.abs(off);
    const style = `transform:translate(-50%,-50%) translate(${tx}px,${ty}px) rotate(${rot}deg) scale(${scale});z-index:${z};`;
    return cardFace(id, i === 2 ? 'rarity-legendary' : '', style);
  }).join('');

  app.innerHTML = `
    <div class="title-screen">
      <div class="title-left">
        <div class="title-crest">${crestSVG(150)}</div>
        <div class="title-fan">${fan}</div>
      </div>
      <div class="title-main">
        <div class="title-kicker">Make.fun · Best Card Game</div>
        <h1 class="title-h1">Gilded Penguins</h1>
        <h2 class="title-h2">Duel of the Ice Court</h2>
        <p class="title-tag">A turn-based card duel for the frozen throne. Marshal four penguin houses,
        spend energy crystals, and break your rival hero before yours shatters.</p>

        <div class="diff-row" id="diffRow">
          ${['easy', 'normal', 'hard'].map((d) => `
            <button class="diff-opt ${d === difficulty ? 'sel' : ''}" data-diff="${d}">
              <span class="diff-name">${d[0].toUpperCase() + d.slice(1)}</span>
              <span class="diff-desc">${diffDesc(d)}</span>
            </button>`).join('')}
        </div>

        <button class="btn-play" id="playBtn">Enter the Ice Court ▸</button>

        <div class="howto">
          <span class="kw-chip"><b>Rush</b> strike at once</span>
          <span class="kw-chip"><b>Guard</b> must be hit first</span>
          <span class="kw-chip"><b>Shield</b> ignores first blow</span>
          <span class="kw-chip"><b>Frost</b> freeze a turn</span>
          <span class="kw-chip">Drop their hero from <b>30</b> to <b>0</b></span>
        </div>
      </div>
    </div>`;

  document.getElementById('diffRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-diff]');
    if (!b) return;
    difficulty = b.dataset.diff;
    showTitle();
  });
  document.getElementById('playBtn').addEventListener('click', newGame);
}

function diffDesc(d) {
  return d === 'easy' ? 'Squire Pip blunders · 30 HP'
    : d === 'normal' ? 'Baron Frost plays the curve · 30 HP'
    : 'Archon Glacius, ruthless · 36 HP';
}

// ---------- game lifecycle ----------

function newGame() {
  const state = createGame(SEED, difficulty);
  startTable(state, { onExit });
}

function onExit(what) {
  if (what === 'again') newGame();
  else showTitle();
}

// ---------- screenshot staging ----------
// Build board units/hands directly so a shot renders a believable live position.

let sUid = 90000;
function unit(id, mods = {}) {
  const c = CARDS[id];
  return {
    uid: sUid++, id,
    atk: mods.atk ?? c.atk, hp: mods.hp ?? c.hp, maxHp: mods.maxHp ?? c.hp,
    keywords: [...(c.keywords || [])],
    shield: mods.shield ?? (c.keywords || []).includes('Shield'),
    frozen: mods.frozen ?? false,
    canAttack: mods.canAttack ?? false,
    justSummoned: false,
  };
}
function hand(ids) { return ids.map((id) => ({ uid: sUid++, id })); }

function stagePlay() {
  const s = createGame(SEED, 'normal');
  const me = s.players.player, ai = s.players.ai;
  s.active = 'player';
  s.turn = 11;
  me.hero.hp = 21; ai.hero.hp = 13;
  me.maxEnergy = 8; me.energy = 4;
  ai.maxEnergy = 8; ai.energy = 0;
  me.board = [
    unit('empress_aurelia', { atk: 8, hp: 8, maxHp: 8, shield: true }),
    unit('emperor_knight', { canAttack: true }),
    unit('gentoo_raider', { canAttack: true, hp: 2 }),
    unit('ice_herald', { atk: 4, hp: 5, maxHp: 5 }),
    unit('chin_sentry'),
  ];
  ai.board = [
    unit('tundra_colossus', { hp: 5 }),
    unit('glacier_warden', { hp: 3 }),
    unit('gentoo_skirmisher', { frozen: true }),
    unit('avalanche', { hp: 4 }),
  ];
  me.hand = hand(['blizzard', 'frost_nova', 'war_banner', 'royal_feast', 'ice_shard']);
  ai.hand = hand(['chin_sentry', 'emperor_squire', 'ice_shard', 'gentoo_darter']);
  me.deck = me.deck.slice(0, 12); ai.deck = ai.deck.slice(0, 9);
  s.stats = { turns: 11, damageDealt: 37, cardsPlayed: 15 };
  s.log = [
    { text: '— Your turn (8 energy) —', cls: 'turn-you' },
    { text: 'Baron Frost summons Avalanche Matriarch.', cls: 'ai' },
    { text: 'You summon Empress Aurelia — the court rallies.', cls: 'you' },
    { text: 'Your minions gain +2/+2 and Shield.', cls: 'good' },
    { text: 'Emperor Knight shatters Glacier Warden.', cls: 'you' },
    { text: 'You cast Frost Nova — the enemy line freezes.', cls: 'you' },
    { text: 'Floe Skirmisher is frozen solid.', cls: 'you' },
    { text: 'Current Raider strikes Baron Frost for 4.', cls: 'you' },
  ];
  startTable(s, { onExit });
}

// A card-spotlight shot: a big fan of marquee cards over an ice/gold glow, with a cast burst.
function stageCards() {
  const ids = ['tundra_colossus', 'gentoo_raider', 'empress_aurelia', 'frost_nova', 'emperor_knight'];
  const mid = (ids.length - 1) / 2;
  const cards = ids.map((id, i) => {
    const off = i - mid;
    const rot = off * 10;
    const tx = off * 224;
    const ty = Math.abs(off) * 26 - 12;
    const scale = i === 2 ? 1.74 : 1.46;
    const z = 10 - Math.abs(off);
    const style = `transform:translate(-50%,-50%) translate(${tx}px,${ty}px) rotate(${rot}deg) scale(${scale});z-index:${z};`;
    return cardFace(id, i === 2 ? 'rarity-legendary' : '', style);
  }).join('');
  app.innerHTML = `
    <div class="showcase">
      <div class="showcase-kicker">Houses of the Ice Court</div>
      <h1 class="showcase-title">Marshal Four Penguin Houses</h1>
      <div class="showcase-sub">Emperor royalty · Gentoo raiders · Chinstrap walls · Little Blue frost</div>
      <div class="showcase-fan"><div class="showcase-burst"></div>${cards}</div>
    </div>`;
}

function stageEnd(win) {
  const s = createGame(SEED, 'normal');
  const me = s.players.player, ai = s.players.ai;
  s.turn = win ? 12 : 10;
  me.hero.hp = win ? 19 : 0;
  ai.hero.hp = win ? 0 : 22;
  if (win) {
    me.board = [
      unit('empress_aurelia', { atk: 10, hp: 10, maxHp: 10, shield: true }),
      unit('emperor_knight', { atk: 6, hp: 6, maxHp: 6, shield: true }),
      unit('gentoo_raider', { atk: 6, hp: 4, maxHp: 4 }),
      unit('tundra_colossus', { atk: 8, hp: 9, maxHp: 9 }),
    ];
  }
  s.stats = win ? { turns: 12, damageDealt: 42, cardsPlayed: 16 } : { turns: 10, damageDealt: 23, cardsPlayed: 11 };
  s.phase = win ? 'win' : 'lose';
  startTable(s, { onExit });
}

// ---------- route ----------

if (SHOT === 'play') { setMuted(true); stagePlay(); }
else if (SHOT === 'cards') { setMuted(true); stageCards(); }
else if (SHOT === 'win') { setMuted(true); stageEnd(true); }
else if (SHOT === 'lose') { setMuted(true); stageEnd(false); }
else if (SHOT === 'title') { showTitle(); }
else { showTitle(); }
