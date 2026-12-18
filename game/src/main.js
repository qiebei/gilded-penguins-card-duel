// Bootstrap: title screen, difficulty select, and screenshot staging (?shot=title|play|win|lose).
// Hands the live game off to ui.js; staged shots build a real mid-game/end state and render the
// actual table UI (no mockups).
import { createGame, startTurn } from './engine.js';
import { CARDS } from './cards.js';
import { crestSVG, penguinSVG } from './art.js';
import { startTable, bindInput } from './ui.js';
import { setMuted } from './audio.js';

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
  app.innerHTML = `
    <div class="title-screen">
      <div class="title-left">
        <div class="title-crest">${crestSVG(220)}</div>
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
          <h3>How to Play</h3>
          <ul>
            <li><b>Goal:</b> reduce the enemy hero from 30 HP to 0 before yours falls.</li>
            <li><b>Energy</b> grows +1 each turn (max 10) and refills — spend it on cards.</li>
            <li><b>Click a hand card</b> to summon a minion or cast a spell; targeted spells highlight valid targets.</li>
            <li><b>Click your ready minion</b>, then an enemy, to attack. New minions have summoning sickness (except <i>Rush</i>).</li>
            <li><b>Keywords:</b> <i>Rush</i> (attack at once) · <i>Guard</i> (must be attacked first) · <i>Shield</i> (ignores first hit) · <i>Frost</i> (freeze: skips a turn).</li>
            <li><b>Controls:</b> 1–7 play card · click to attack · E end turn · Esc / right-click cancel · M mute · R restart.</li>
          </ul>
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
  s.turn = 9;
  me.hero.hp = 24; ai.hero.hp = 17;
  me.maxEnergy = 6; me.energy = 5;
  ai.maxEnergy = 6; ai.energy = 0;
  me.board = [
    unit('emperor_knight', { canAttack: true }),
    unit('gentoo_raider', { canAttack: true, hp: 2 }),
    unit('chin_sentry'),
    unit('ice_herald', { atk: 4, hp: 5, maxHp: 5 }),
  ];
  ai.board = [
    unit('glacier_warden', { hp: 3 }),
    unit('tundra_colossus'),
    unit('gentoo_skirmisher', { frozen: true }),
  ];
  me.hand = hand(['blizzard', 'empress_aurelia', 'ice_shard', 'war_banner', 'royal_feast']);
  ai.hand = hand(['chin_sentry', 'emperor_squire', 'ice_shard', 'gentoo_darter']);
  me.deck = me.deck.slice(0, 14); ai.deck = ai.deck.slice(0, 11);
  s.stats = { turns: 9, damageDealt: 31, cardsPlayed: 12 };
  s.log = [
    { text: '— Your turn (6 energy) —', cls: 'turn-you' },
    { text: 'Baron Frost summons Tundra Colossus.', cls: 'ai' },
    { text: 'Emperor Knight clashes with Glacier Warden.', cls: 'you' },
    { text: "Glacier Warden's shield shatters.", cls: 'sys' },
    { text: 'You cast Frost Nova — the enemy line freezes.', cls: 'you' },
    { text: 'Gentoo Skirmisher is frozen solid.', cls: 'you' },
    { text: 'Current Raider strikes Baron Frost for 4.', cls: 'you' },
  ];
  startTable(s, { onExit });
}

function stageEnd(win) {
  const s = createGame(SEED, 'normal');
  const me = s.players.player, ai = s.players.ai;
  s.turn = win ? 12 : 10;
  me.hero.hp = win ? 19 : 0;
  ai.hero.hp = win ? 0 : 22;
  s.stats = win ? { turns: 12, damageDealt: 42, cardsPlayed: 16 } : { turns: 10, damageDealt: 23, cardsPlayed: 11 };
  s.phase = win ? 'win' : 'lose';
  startTable(s, { onExit });
}

// ---------- route ----------

if (SHOT === 'play') { setMuted(true); stagePlay(); }
else if (SHOT === 'win') { setMuted(true); stageEnd(true); }
else if (SHOT === 'lose') { setMuted(true); stageEnd(false); }
else if (SHOT === 'title') { showTitle(); }
else { showTitle(); }
