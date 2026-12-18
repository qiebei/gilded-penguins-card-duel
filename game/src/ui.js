// UI layer: renders game state to the DOM, handles mouse/keyboard input, and plays juice
// (lunges, floating damage, HP pulse, turn-banner sweep, confetti). All animation is derived
// by diffing HP snapshots across an action, so rendering stays a simple full redraw.
import {
  createGame, startTurn, endTurn, playCard, canPlayCard, cardNeedsTarget, validTargets,
  canAttack, performAttack, validAttackTargets, aiNextAction, findUnit, MAX_ENERGY,
} from './engine.js';
import { CARDS } from './cards.js';
import { penguinSVG, crestSVG, FACTION, RARITY } from './art.js';
import { sfx, toggleMute, isMuted, setMuted } from './audio.js';

const GLYPH = { Emperor: '♛', Gentoo: '✦', Chinstrap: '❖', LittleBlue: '❄' };
const FNAME = { Emperor: 'Emperor', Gentoo: 'Gentoo', Chinstrap: 'Chinstrap', LittleBlue: 'Little Blue' };

// Runtime singleton.
const G = {
  state: null,
  root: null,
  fx: null,
  targeting: null,   // { kind:'play'|'attack', handIndex?, attackerUid?, valid:[refs] }
  busy: false,
  onExit: null,
};

// ---------- public entry ----------

export function startTable(state, { onExit } = {}) {
  G.state = state;
  G.onExit = onExit;
  G.targeting = null;
  G.busy = false;
  attachHooks(state);
  render();
  // Opening turn banner (only for a live game, not a staged end screen).
  if (state.phase === 'play') bannerSweep('Your Turn', 'you');
}

// Hooks map engine events → sound effects (visuals come from the HP diff).
function attachHooks(state) {
  state.hooks = {
    playUnit: () => sfx.play(),
    playSpell: () => sfx.spell(),
    attack: () => sfx.attack(),
    unitHurt: () => sfx.hurt(),
    heroHurt: () => sfx.hurt(),
    heroHeal: () => sfx.shield(),
    freeze: () => sfx.frost(),
    shieldBreak: () => sfx.shield(),
    draw: () => sfx.draw(),
    buff: () => sfx.shield(),
  };
}

// ---------- rendering ----------

function render() {
  const s = G.state;
  if (!s) return;
  if (s.phase === 'win' || s.phase === 'lose') { renderEnd(); return; }
  const me = s.players.player, ai = s.players.ai;
  G.root.innerHTML = `
    <div class="table">
      <div class="side-rail">
        <div class="rail-crest">${crestSVG(96)}</div>
        <div class="rail-title">Ice Court<span>Duel</span></div>
        <div class="rail-diff diff-${s.difficulty}">${s.difficulty.toUpperCase()} · seed ${s.seed}</div>
        <div class="rail-log" id="log">${renderLog(s)}</div>
        <div class="rail-decks">
          <div class="deckbox"><span class="dk-n">${ai.deck.length}</span><span class="dk-l">foe deck</span></div>
          <div class="deckbox"><span class="dk-n">${me.deck.length}</span><span class="dk-l">your deck</span></div>
        </div>
        <button class="mute-btn" data-act="mute">${isMuted() ? '🔇 muted' : '🔊 sound'}</button>
      </div>

      <div class="field">
        ${renderHeroStrip(s, 'ai')}
        <div class="board board-ai" data-row="ai">${renderBoard(s, 'ai')}</div>
        <div class="divider">
          <div class="turn-tag ${s.active === 'player' ? 'is-you' : 'is-ai'}">
            ${s.active === 'player' ? '✦ Your move' : '❄ Opponent thinking…'}
          </div>
          <div class="last-log">${s.log.length ? esc(s.log[s.log.length - 1].text) : ''}</div>
        </div>
        <div class="board board-me" data-row="player">${renderBoard(s, 'player')}</div>
        ${renderHeroStrip(s, 'player')}
        <div class="hand" id="hand">${renderHand(s)}</div>
      </div>
    </div>`;
  const log = document.getElementById('log');
  if (log) log.scrollTop = log.scrollHeight;
}

function renderLog(s) {
  return s.log.slice(-14).map((l) => `<div class="lg lg-${l.cls}">${esc(l.text)}</div>`).join('');
}

function renderHeroStrip(s, side) {
  const p = s.players[side];
  const isMe = side === 'player';
  const faded = targetFaded(side, true) ? 'faded' : '';
  const targetable = isTargetable({ side, hero: true }) ? 'targetable' : '';
  const energy = isMe ? renderEnergy(p) : renderHandBacks(p);
  const portrait = side === 'ai' ? crestSVG(74) : penguinSVG('Emperor', 'legendary', 4);
  return `
    <div class="hero-strip ${isMe ? 'me' : 'foe'}">
      <div class="hero ${faded} ${targetable}" data-act="${isMe ? 'my-hero' : 'enemy-hero'}" data-side="${side}" data-side-hero="${side}">
        <div class="hero-port">${portrait}</div>
        <div class="hero-info">
          <div class="hero-name">${esc(p.hero.name)}</div>
          <div class="hero-hpbar"><span class="hp-pip">♥</span><span class="hp-num" data-hp-hero="${side}">${p.hero.hp}</span><span class="hp-max">/${p.hero.maxHp}</span></div>
        </div>
      </div>
      <div class="hero-aside">${energy}</div>
      ${isMe ? `<button class="end-turn ${G.busy ? 'disabled' : ''}" data-act="end-turn">End Turn<span>↵ E</span></button>` : ''}
    </div>`;
}

function renderEnergy(p) {
  let gems = '';
  for (let i = 0; i < Math.max(p.maxEnergy, 1); i++) {
    gems += `<span class="crystal ${i < p.energy ? 'on' : 'off'}"></span>`;
  }
  return `<div class="energy"><div class="crystals">${gems}</div><div class="energy-num">${p.energy}<span>/${p.maxEnergy}</span></div></div>`;
}

function renderHandBacks(p) {
  let backs = '';
  const n = Math.min(p.hand.length, 8);
  for (let i = 0; i < n; i++) backs += `<span class="hand-back"></span>`;
  return `<div class="foe-hand"><div class="backs">${backs}</div><div class="foe-hand-n">${p.hand.length} cards</div></div>`;
}

function renderBoard(s, side) {
  const p = s.players[side];
  if (p.board.length === 0) {
    return `<div class="board-empty">${side === 'ai' ? 'enemy ice floe' : 'your ice floe'}</div>`;
  }
  return p.board.map((u) => renderMinion(s, side, u)).join('');
}

function renderMinion(s, side, u) {
  const c = CARDS[u.id];
  const isMe = side === 'player';
  const ready = isMe && canAttack(s, 'player', u.uid).ok;
  const selected = G.targeting && G.targeting.kind === 'attack' && G.targeting.attackerUid === u.uid;
  const targetable = isTargetable({ side, uid: u.uid });
  const faded = targetFaded(side, false) && !targetable ? 'faded' : '';
  const buffAtk = u.atk > c.atk, lowHp = u.hp < u.maxHp, buffHp = u.maxHp > c.hp;
  return `
    <div class="minion faction-${c.faction} rarity-${c.rarity} ${ready ? 'ready' : ''} ${selected ? 'selected' : ''} ${targetable ? 'targetable' : ''} ${faded} ${u.frozen ? 'frozen' : ''}"
         data-act="${isMe ? 'my-minion' : 'enemy-minion'}" data-uid="${u.uid}" data-side="${side}">
      <div class="m-art">${penguinSVG(c.faction, c.rarity, c.variant, c.keywordArt || c.keywords[0] || null)}</div>
      <div class="m-name">${esc(c.name)}</div>
      <div class="m-keys">${u.keywords.map((k) => `<span class="key key-${k}">${k}</span>`).join('')}</div>
      ${u.shield ? '<div class="m-shield"></div>' : ''}
      ${u.frozen ? '<div class="m-frost"></div>' : ''}
      <div class="m-atk ${buffAtk ? 'buffed' : ''}">${u.atk}</div>
      <div class="m-hp ${lowHp ? 'hurt' : buffHp ? 'buffed' : ''}">${u.hp}</div>
    </div>`;
}

function renderHand(s) {
  const p = s.players.player;
  const n = p.hand.length;
  return p.hand.map((inst, i) => {
    const c = CARDS[inst.id];
    const playable = s.active === 'player' && !G.busy && canPlayCard(s, 'player', i).ok;
    const selected = G.targeting && G.targeting.kind === 'play' && G.targeting.handIndex === i;
    // Gentle fan: rotate/translate around centre.
    const mid = (n - 1) / 2;
    const off = i - mid;
    const rot = off * 3.2;
    const ty = Math.abs(off) * 7;
    return `
      <div class="card faction-${c.faction} rarity-${c.rarity} type-${c.type} ${playable ? 'playable' : 'unplayable'} ${selected ? 'selected' : ''}"
           data-act="hand-card" data-idx="${i}"
           style="transform:rotate(${rot}deg) translateY(${ty}px);--rot:${rot}deg;--ty:${ty}px;">
        <div class="c-cost">${c.cost}</div>
        <div class="c-art">${penguinSVG(c.faction, c.rarity, c.variant, c.keywordArt || (c.keywords && c.keywords[0]) || null)}</div>
        <div class="c-banner"><span class="c-glyph">${GLYPH[c.faction]}</span><span class="c-name">${esc(c.name)}</span></div>
        <div class="c-suit">${FNAME[c.faction]} · ${RARITY[c.rarity].name}</div>
        <div class="c-text">${esc(c.text)}</div>
        ${c.type === 'unit'
          ? `<div class="c-atk">${c.atk}</div><div class="c-hp">${c.hp}</div>`
          : `<div class="c-spell">✶</div>`}
      </div>`;
  }).join('');
}

// ---------- targeting helpers ----------

function isTargetable(ref) {
  if (!G.targeting) return false;
  return G.targeting.valid.some((t) => (t.hero && ref.hero && t.side === ref.side) || (!t.hero && !ref.hero && t.uid === ref.uid));
}
// Dim non-targets when in targeting mode.
function targetFaded(side, isHero) {
  if (!G.targeting) return false;
  return true; // everything non-targetable gets faded; targetable overrides in caller
}

// ---------- input ----------

export function bindInput(root, fx) {
  G.root = root; G.fx = fx;
  root.addEventListener('click', onClick);
  root.addEventListener('contextmenu', (e) => { if (G.targeting) { e.preventDefault(); cancelTargeting(); } });
  window.addEventListener('keydown', onKey);
}

function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el) { if (G.targeting) cancelTargeting(); return; }
  const act = el.dataset.act;
  if (act === 'mute') { const m = toggleMute(); render(); return; }
  if (act === 'play-again') { G.onExit && G.onExit('again'); return; }
  if (act === 'menu') { G.onExit && G.onExit('menu'); return; }
  if (G.busy) return;
  const s = G.state;
  if (s.phase !== 'play') return;

  if (act === 'end-turn') { endPlayerTurn(); return; }

  if (act === 'hand-card') {
    const idx = +el.dataset.idx;
    handCardClicked(idx, el);
    return;
  }
  if (act === 'my-minion') {
    const uid = +el.dataset.uid;
    minionClicked(uid, el);
    return;
  }
  // Clicking a potential target (enemy minion/hero or any during spell targeting)
  if (act === 'enemy-minion' || act === 'enemy-hero' || act === 'my-hero') {
    const ref = act === 'enemy-hero' || act === 'my-hero'
      ? { side: el.dataset.side, hero: true }
      : { side: el.dataset.side, uid: +el.dataset.uid };
    targetClicked(ref, el);
    return;
  }
}

function handCardClicked(idx, el) {
  const s = G.state;
  const chk = canPlayCard(s, 'player', idx);
  if (!chk.ok) { shake(el); toast(chk.reason); sfx.error(); return; }
  const inst = s.players.player.hand[idx];
  // Cancel any existing selection.
  if (G.targeting && G.targeting.kind === 'play' && G.targeting.handIndex === idx) { cancelTargeting(); return; }
  if (cardNeedsTarget(s, 'player', inst)) {
    const c = CARDS[inst.id];
    G.targeting = { kind: 'play', handIndex: idx, valid: validTargets(s, 'player', { target: c.target }) };
    render();
    toast('Choose a target (Esc to cancel)');
  } else {
    commit(() => playCard(s, 'player', idx, null));
    maybeEndOnEmpty();
  }
}

function minionClicked(uid, el) {
  const s = G.state;
  const chk = canAttack(s, 'player', uid);
  if (!chk.ok) { shake(el); toast(chk.reason); sfx.error(); return; }
  if (G.targeting && G.targeting.kind === 'attack' && G.targeting.attackerUid === uid) { cancelTargeting(); return; }
  G.targeting = { kind: 'attack', attackerUid: uid, valid: validAttackTargets(s, 'player') };
  render();
  toast('Choose a target to strike');
}

function targetClicked(ref, el) {
  if (!G.targeting) return;
  if (!isTargetable(ref)) { shake(el); return; }
  const s = G.state;
  if (G.targeting.kind === 'play') {
    const idx = G.targeting.handIndex;
    G.targeting = null;
    commit(() => playCard(s, 'player', idx, ref));
  } else {
    const uid = G.targeting.attackerUid;
    G.targeting = null;
    attackWithAnim('player', uid, ref);
  }
}

function cancelTargeting() { G.targeting = null; render(); }

function onKey(e) {
  const s = G.state;
  if (!s) return;
  if (e.key === 'm' || e.key === 'M') { toggleMute(); render(); return; }
  if (s.phase === 'win' || s.phase === 'lose') {
    if (e.key === 'r' || e.key === 'R' || e.key === 'Enter') G.onExit && G.onExit('again');
    return;
  }
  if (G.busy) return;
  if (e.key === 'Escape') { if (G.targeting) cancelTargeting(); return; }
  if (e.key === 'e' || e.key === 'E') { endPlayerTurn(); return; }
  if (e.key >= '1' && e.key <= '7') {
    const idx = +e.key - 1;
    const card = document.querySelector(`[data-act="hand-card"][data-idx="${idx}"]`);
    if (card) handCardClicked(idx, card);
  }
}

// ---------- action commit + FX ----------

function snapshotHp() {
  const s = G.state, m = {};
  for (const side of ['player', 'ai']) {
    m['hero_' + side] = s.players[side].hero.hp;
    for (const u of s.players[side].board) m['u_' + u.uid] = u.hp;
  }
  return m;
}
function snapshotRects() {
  const m = {};
  for (const side of ['player', 'ai']) {
    const h = G.root.querySelector(`[data-side-hero="${side}"]`);
    if (h) m['hero_' + side] = h.getBoundingClientRect();
  }
  G.root.querySelectorAll('[data-uid]').forEach((el) => { m['u_' + el.dataset.uid] = el.getBoundingClientRect(); });
  return m;
}

// Run a state mutation, re-render, then spawn damage/heal/death FX from the HP diff.
function commit(mutator) {
  const beforeHp = snapshotHp();
  const beforeRects = snapshotRects();
  mutator();
  render();
  flushFx(beforeHp, beforeRects);
  if (G.state.phase !== 'play') scheduleEnd();
}

function flushFx(beforeHp, beforeRects) {
  const s = G.state;
  const fxRect = G.fx.getBoundingClientRect();
  const aliveNow = new Set();
  for (const side of ['player', 'ai']) for (const u of s.players[side].board) aliveNow.add('u_' + u.uid);
  // Units: damage / heal floats on survivors.
  for (const side of ['player', 'ai']) {
    for (const u of s.players[side].board) {
      const key = 'u_' + u.uid;
      const prev = beforeHp[key];
      if (prev === undefined) continue;
      const el = G.root.querySelector(`[data-uid="${u.uid}"]`);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (u.hp < prev) { floatNum(r, fxRect, -(prev - u.hp), 'dmg'); pulse(el, 'hit'); }
      else if (u.hp > prev) { floatNum(r, fxRect, '+' + (u.hp - prev), 'heal'); pulse(el, 'buff'); }
    }
  }
  // Deaths: poof at last known rect.
  for (const key of Object.keys(beforeHp)) {
    if (key.startsWith('u_') && !aliveNow.has(key) && beforeRects[key]) {
      poof(beforeRects[key], fxRect);
    }
  }
  // Heroes.
  for (const side of ['player', 'ai']) {
    const prev = beforeHp['hero_' + side];
    const now = s.players[side].hero.hp;
    const el = G.root.querySelector(`[data-side-hero="${side}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (now < prev) { floatNum(r, fxRect, -(prev - now), 'dmg'); pulse(el, 'hit'); }
    else if (now > prev) { floatNum(r, fxRect, '+' + (now - prev), 'heal'); pulse(el, 'buff'); }
  }
}

function floatNum(targetRect, fxRect, text, cls) {
  const d = document.createElement('div');
  d.className = 'fx-num fx-' + cls;
  d.textContent = text;
  d.style.left = (targetRect.left - fxRect.left + targetRect.width / 2) + 'px';
  d.style.top = (targetRect.top - fxRect.top + targetRect.height / 2) + 'px';
  G.fx.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}
function poof(rect, fxRect) {
  const d = document.createElement('div');
  d.className = 'fx-poof';
  d.style.left = (rect.left - fxRect.left + rect.width / 2) + 'px';
  d.style.top = (rect.top - fxRect.top + rect.height / 2) + 'px';
  G.fx.appendChild(d);
  setTimeout(() => d.remove(), 650);
}
function pulse(el, cls) { el.classList.add('pulse-' + cls); setTimeout(() => el.classList.remove('pulse-' + cls), 420); }
function shake(el) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 420); }

// ---------- attack with lunge ----------

function attackWithAnim(side, attackerUid, targetRef, after) {
  const el = G.root.querySelector(`[data-uid="${attackerUid}"]`);
  if (el) el.classList.add(side === 'player' ? 'strike-up' : 'strike-down');
  setTimeout(() => {
    commit(() => performAttack(G.state, side, attackerUid, targetRef));
    if (after) after();
  }, 150);
}

// ---------- turn flow ----------

function endPlayerTurn() {
  if (G.busy || G.state.phase !== 'play') return;
  if (G.targeting) cancelTargeting();
  commit(() => endTurn(G.state)); // startTurn for AI happens inside endTurn
  if (G.state.phase !== 'play') return;
  bannerSweep(`${G.state.players.ai.hero.name}'s Turn`, 'ai');
  runAI();
}

// When the player can no longer do anything meaningful, nudge nothing — they press End Turn.
function maybeEndOnEmpty() {}

function runAI() {
  G.busy = true;
  render();
  const step = () => {
    const s = G.state;
    if (s.phase !== 'play') { G.busy = false; render(); return; }
    const act = aiNextAction(s);
    if (act.kind === 'end') {
      // AI passes → player's turn begins.
      commit(() => endTurn(s));
      G.busy = false;
      if (s.phase === 'play') { render(); bannerSweep('Your Turn', 'you'); }
      return;
    }
    if (act.kind === 'play') {
      commit(() => playCard(s, 'ai', act.handIndex, act.target));
      setTimeout(step, 560);
    } else if (act.kind === 'attack') {
      attackWithAnim('ai', act.attackerUid, act.target, () => setTimeout(step, 520));
    }
  };
  setTimeout(step, 620);
}

// ---------- banners / end screen ----------

function bannerSweep(text, who) {
  const b = document.createElement('div');
  b.className = 'turn-banner banner-' + who;
  b.innerHTML = `<span>${esc(text)}</span>`;
  G.fx.appendChild(b);
  if (who === 'you') sfx.turn();
  setTimeout(() => b.remove(), 1200);
}

function scheduleEnd() {
  setTimeout(() => { render(); }, 700);
}

function renderEnd() {
  const s = G.state;
  const win = s.phase === 'win';
  if (win) sfx.win(); else sfx.lose();
  if (win) confetti();
  const board = s.players.player.board || [];
  const lineup = win && board.length
    ? `<div class="end-lineup">${board.map((u) => renderMinion(s, 'player', u)).join('')}</div>`
    : '';
  G.root.innerHTML = `
    <div class="end-screen ${win ? 'win' : 'lose'}">
      <div class="end-crest">${crestSVG(130)}</div>
      <h1 class="end-title">${win ? 'Victory at the Ice Court' : 'The Court Falls'}</h1>
      <p class="end-sub">${win ? `${esc(s.players.ai.hero.name)} bows before your crest.` : `${esc(s.players.ai.hero.name)} claims the frozen throne.`}</p>
      ${lineup}
      <div class="end-stats">
        <div class="stat"><span class="sv">${s.stats.turns}</span><span class="sl">Turns</span></div>
        <div class="stat"><span class="sv">${s.stats.damageDealt}</span><span class="sl">Damage Dealt</span></div>
        <div class="stat"><span class="sv">${s.stats.cardsPlayed}</span><span class="sl">Cards Played</span></div>
        <div class="stat"><span class="sv">${Math.max(0, s.players.player.hero.hp)}</span><span class="sl">Your HP</span></div>
      </div>
      <div class="end-actions">
        <button class="btn-gold" data-act="play-again">Play Again <span>↵ / R</span></button>
        <button class="btn-ghost" data-act="menu">Main Menu</button>
      </div>
    </div>`;
}

function confetti() {
  for (let i = 0; i < 150; i++) {
    const f = document.createElement('div');
    f.className = 'flake';
    f.style.left = Math.random() * 100 + '%';
    f.style.setProperty('--d', (1.6 + Math.random() * 2.2) + 's');
    f.style.setProperty('--delay', (Math.random() * 1.2) + 's');
    f.style.setProperty('--x', (Math.random() * 120 - 60) + 'px');
    f.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
    f.style.width = f.style.height = (5 + Math.random() * 9) + 'px';
    f.style.background = Math.random() < 0.68 ? '#E8B84B' : '#F5F0E6';
    f.style.boxShadow = '0 0 6px rgba(232,184,75,0.5)';
    G.fx.appendChild(f);
    setTimeout(() => f.remove(), 4200);
  }
}

// ---------- utilities ----------

let toastTimer = null;
function toast(text) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; G.fx.appendChild(t); }
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1600);
}

function esc(str) {
  return String(str).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
