// Game engine: rules, state transitions, and the AI opponent.
// Pure logic over a plain state object; the UI (ui.js) reads state to render and calls these
// primitives for the player, then drives the AI one action at a time via aiNextAction().
import { makeRng } from './rng.js';
import { CARDS, DECK_LIST } from './cards.js';

export const MAX_BOARD = 5;
export const MAX_ENERGY = 10;
export const HERO_HP = 30;
export const HARD_AI_HP = 36;

let UID = 1;
const nextUid = () => UID++;

// ---------- construction ----------

function instantiateHandCard(id) { return { uid: nextUid(), id }; }

function makeUnit(id) {
  const c = CARDS[id];
  return {
    uid: nextUid(), id,
    atk: c.atk, hp: c.hp, maxHp: c.hp,
    keywords: [...(c.keywords || [])],
    shield: (c.keywords || []).includes('Shield'),
    frozen: false,
    canAttack: false,       // summoning sickness unless Rush (set in playCard)
    justSummoned: true,
  };
}

export function createGame(seed, difficulty) {
  UID = 1;
  const rng = makeRng(seed);
  const aiHp = difficulty === 'hard' ? HARD_AI_HP : HERO_HP;
  const mkPlayer = (name, isAI, hp) => ({
    name, isAI,
    hero: { hp, maxHp: hp, name },
    deck: rng.shuffle(DECK_LIST.slice()),
    hand: [], board: [],
    energy: 0, maxEnergy: 0, fatigue: 0,
  });
  const state = {
    seed, difficulty, rng,
    players: {
      player: mkPlayer('You', false, HERO_HP),
      ai: mkPlayer(difficulty === 'hard' ? 'Archon Glacius' : difficulty === 'easy' ? 'Squire Pip' : 'Baron Frost', true, aiHp),
    },
    active: 'player',
    turn: 0,
    phase: 'play',           // 'play' | 'win' | 'lose'
    log: [],
    stats: { turns: 0, damageDealt: 0, cardsPlayed: 0 },
    hooks: {},               // UI animation callbacks, optional
    pendingToast: null,
  };
  // Opening hands: 4 each, no fatigue. Player is dealt first.
  for (let i = 0; i < 4; i++) { rawDraw(state, 'player'); rawDraw(state, 'ai'); }
  log(state, `The Ice Court convenes. ${state.players.ai.hero.name} takes the opposite throne.`, 'sys');
  startTurn(state, 'player');
  return state;
}

// ---------- helpers ----------

const other = (side) => (side === 'player' ? 'ai' : 'player');
const P = (state, side) => state.players[side];
const hook = (state, name, ...args) => { const h = state.hooks[name]; if (h) h(...args); };

function log(state, text, cls = '') {
  state.log.push({ text, cls });
  if (state.log.length > 60) state.log.shift();
  hook(state, 'log', { text, cls });
}

function toast(state, text) { state.pendingToast = text; hook(state, 'toast', text); }

export function findUnit(state, ref) {
  if (!ref || ref.hero) return null;
  return P(state, ref.side).board.find((u) => u.uid === ref.uid) || null;
}

function guardsOf(state, side) {
  return P(state, side).board.filter((u) => u.keywords.includes('Guard'));
}

// ---------- draw / turns ----------

function rawDraw(state, side) {
  const p = P(state, side);
  if (p.deck.length === 0) {
    p.fatigue += 1;
    p.hero.hp -= p.fatigue;
    log(state, `${p.name} is out of cards — ${p.fatigue} fatigue damage!`, side === 'player' ? 'bad' : 'good');
    hook(state, 'heroHurt', side, p.fatigue);
    checkGameEnd(state);
    return null;
  }
  const id = p.deck.shift();
  // Hand cap of 10; overdraw is burned.
  if (p.hand.length >= 10) {
    log(state, `${p.name}'s hand is full — ${CARDS[id].name} is discarded.`, 'sys');
    return null;
  }
  const card = instantiateHandCard(id);
  p.hand.push(card);
  return card;
}

export function startTurn(state, side) {
  state.active = side;
  state.turn += 1;
  const p = P(state, side);
  p.maxEnergy = Math.min(MAX_ENERGY, p.maxEnergy + 1);
  p.energy = p.maxEnergy;
  // Ready units; thaw frozen ones (they miss exactly this turn, then act next).
  for (const u of p.board) {
    if (u.frozen) { u.frozen = false; u.canAttack = false; }
    else u.canAttack = u.atk > 0;
    u.justSummoned = false;
  }
  log(state, `— ${p.name}'s turn (${p.maxEnergy} energy) —`, side === 'player' ? 'turn-you' : 'turn-ai');
  hook(state, 'turnStart', side);
  const drawn = rawDraw(state, side);
  if (drawn) hook(state, 'draw', side);
}

export function endTurn(state) {
  if (state.phase !== 'play') return;
  if (state.active === 'player') state.stats.turns += 1;
  const nextSide = other(state.active);
  startTurn(state, nextSide);
}

// ---------- playing cards ----------

function spellHasValidTarget(state, side, card) {
  const t = card.target;
  if (!t || t === 'none') return true;
  const targets = validTargets(state, side, card);
  return targets.length > 0;
}

// Valid target refs for a targeted play (spell or battlecry).
export function validTargets(state, side, card) {
  const t = card.target;
  const out = [];
  const add = (s) => { for (const u of P(state, s).board) out.push({ side: s, uid: u.uid }); };
  if (t === 'anyUnit') { add('player'); add('ai'); }
  else if (t === 'enemyUnit') add(other(side));
  else if (t === 'anyTarget') {
    add('player'); add('ai');
    out.push({ side: 'player', hero: true });
    out.push({ side: 'ai', hero: true });
  }
  else if (t === 'friendlyUnit') add(side);
  return out;
}

export function canPlayCard(state, side, handIndex) {
  const p = P(state, side);
  const inst = p.hand[handIndex];
  if (!inst) return { ok: false, reason: 'No card there.' };
  const c = CARDS[inst.id];
  if (state.active !== side) return { ok: false, reason: 'Not your turn.' };
  if (c.cost > p.energy) return { ok: false, reason: `Needs ${c.cost} energy — you have ${p.energy}.` };
  if (c.type === 'unit' && p.board.length >= MAX_BOARD) return { ok: false, reason: 'Your board is full (max 5).' };
  if (c.type === 'spell' && c.target && c.target !== 'none' && !spellHasValidTarget(state, side, { target: c.target })) {
    return { ok: false, reason: 'No valid target for that spell.' };
  }
  return { ok: true };
}

// Does this card need the player to pick a target before it resolves?
export function cardNeedsTarget(state, side, inst) {
  const c = CARDS[inst.id];
  const t = c.target;
  if (!t || t === 'none') return false;
  // Only prompt if a valid target actually exists.
  return validTargets(state, side, { target: t }).length > 0;
}

export function playCard(state, side, handIndex, targetRef = null) {
  const chk = canPlayCard(state, side, handIndex);
  if (!chk.ok) return chk;
  const p = P(state, side);
  const inst = p.hand[handIndex];
  const c = CARDS[inst.id];
  p.energy -= c.cost;
  p.hand.splice(handIndex, 1);
  if (side === 'player') state.stats.cardsPlayed += 1;

  if (c.type === 'unit') {
    const unit = makeUnit(inst.id);
    unit.canAttack = unit.keywords.includes('Rush');
    p.board.push(unit);
    log(state, `${p.name} summons ${c.name}.`, side === 'player' ? 'you' : 'ai');
    hook(state, 'playUnit', side, unit);
    if (c.battlecry) applyEffect(state, side, c.battlecry, targetRef, unit);
  } else {
    log(state, `${p.name} casts ${c.name}.`, side === 'player' ? 'you' : 'ai');
    hook(state, 'playSpell', side, inst.id, targetRef);
    applyEffect(state, side, c.effect, targetRef, null);
  }
  checkDeaths(state);
  checkGameEnd(state);
  return { ok: true };
}

// ---------- effects ----------

function applyEffect(state, side, effect, targetRef, sourceUnit) {
  const foe = other(side);
  switch (effect.type) {
    case 'damage': {
      if (targetRef && targetRef.hero) damageHero(state, targetRef.side, effect.amount, side);
      else {
        const u = findUnit(state, targetRef);
        if (u) damageUnit(state, u, effect.amount, side);
      }
      break;
    }
    case 'damageAllEnemies': {
      for (const u of [...P(state, foe).board]) damageUnit(state, u, effect.amount, side);
      log(state, `A chill sweeps the enemy line for ${effect.amount}.`, side === 'player' ? 'you' : 'ai');
      break;
    }
    case 'heal': {
      const h = P(state, side).hero;
      const before = h.hp;
      h.hp = Math.min(h.maxHp, h.hp + effect.amount);
      log(state, `${P(state, side).name} restores ${h.hp - before} Health.`, side === 'player' ? 'you' : 'ai');
      hook(state, 'heroHeal', side, h.hp - before);
      break;
    }
    case 'draw': {
      for (let i = 0; i < effect.amount; i++) rawDraw(state, side);
      hook(state, 'draw', side);
      break;
    }
    case 'buffBoard': {
      const units = P(state, side).board.filter((u) => effect.includeSelf || u !== sourceUnit);
      for (const u of units) {
        u.atk += effect.atk || 0;
        u.maxHp += effect.hp || 0;
        u.hp += effect.hp || 0;
        if (effect.shield) u.shield = true;
      }
      if (units.length) {
        log(state, `${P(state, side).name}'s minions gain +${effect.atk || 0}/+${effect.hp || 0}${effect.shield ? ' and Shield' : ''}.`, side === 'player' ? 'you' : 'ai');
        hook(state, 'buff', side, units);
      }
      break;
    }
    case 'freeze': {
      const u = findUnit(state, targetRef);
      if (u) { u.frozen = true; u.canAttack = false; log(state, `${CARDS[u.id].name} is frozen solid.`, side === 'player' ? 'you' : 'ai'); hook(state, 'freeze', u); }
      break;
    }
    case 'freezeAllEnemies': {
      for (const u of P(state, foe).board) { u.frozen = true; u.canAttack = false; hook(state, 'freeze', u); }
      log(state, `Frost Nova freezes the enemy line.`, side === 'player' ? 'you' : 'ai');
      break;
    }
    default: break;
  }
}

function damageUnit(state, unit, amount, sourceSide) {
  if (amount <= 0) return;
  if (unit.shield) {
    unit.shield = false;
    log(state, `${CARDS[unit.id].name}'s shield shatters.`, 'sys');
    hook(state, 'shieldBreak', unit);
    return;
  }
  unit.hp -= amount;
  if (sourceSide === 'player') state.stats.damageDealt += amount;
  hook(state, 'unitHurt', unit, amount);
}

function damageHero(state, side, amount, sourceSide) {
  if (amount <= 0) return;
  P(state, side).hero.hp -= amount;
  if (sourceSide === 'player' && side === 'ai') state.stats.damageDealt += amount;
  hook(state, 'heroHurt', side, amount);
}

// ---------- attacks ----------

export function validAttackTargets(state, side) {
  const foe = other(side);
  const guards = guardsOf(state, foe);
  const out = [];
  if (guards.length > 0) {
    for (const u of guards) out.push({ side: foe, uid: u.uid });
  } else {
    for (const u of P(state, foe).board) out.push({ side: foe, uid: u.uid });
    out.push({ side: foe, hero: true });
  }
  return out;
}

export function canAttack(state, side, attackerUid) {
  if (state.active !== side || state.phase !== 'play') return { ok: false, reason: 'Not your turn.' };
  const u = P(state, side).board.find((x) => x.uid === attackerUid);
  if (!u) return { ok: false, reason: 'No such minion.' };
  if (u.frozen) return { ok: false, reason: 'That minion is frozen.' };
  if (!u.canAttack) return { ok: false, reason: 'That minion has summoning sickness.' };
  if (u.atk <= 0) return { ok: false, reason: 'That minion has no attack.' };
  return { ok: true };
}

export function performAttack(state, side, attackerUid, targetRef) {
  const chk = canAttack(state, side, attackerUid);
  if (!chk.ok) return chk;
  const valid = validAttackTargets(state, side);
  const legal = valid.some((t) => t.hero ? (targetRef.hero && t.side === targetRef.side) : (!targetRef.hero && t.uid === targetRef.uid));
  if (!legal) return { ok: false, reason: 'Guards must be dealt with first.' };
  const attacker = P(state, side).board.find((x) => x.uid === attackerUid);

  hook(state, 'attack', side, attacker, targetRef);
  if (targetRef.hero) {
    log(state, `${CARDS[attacker.id].name} strikes ${P(state, targetRef.side).name} for ${attacker.atk}.`, side === 'player' ? 'you' : 'ai');
    damageHero(state, targetRef.side, attacker.atk, side);
  } else {
    const target = findUnit(state, targetRef);
    if (!target) return { ok: false, reason: 'Target gone.' };
    log(state, `${CARDS[attacker.id].name} clashes with ${CARDS[target.id].name}.`, side === 'player' ? 'you' : 'ai');
    // Simultaneous combat damage.
    const atkDmg = attacker.atk, defDmg = target.atk;
    damageUnit(state, target, atkDmg, side);
    damageUnit(state, attacker, defDmg, other(side));
  }
  attacker.canAttack = false;
  checkDeaths(state);
  checkGameEnd(state);
  return { ok: true };
}

// ---------- deaths / end ----------

function checkDeaths(state) {
  for (const side of ['player', 'ai']) {
    const p = P(state, side);
    const dead = p.board.filter((u) => u.hp <= 0);
    for (const u of dead) { log(state, `${CARDS[u.id].name} falls.`, 'sys'); hook(state, 'death', side, u); }
    p.board = p.board.filter((u) => u.hp > 0);
  }
}

export function checkGameEnd(state) {
  if (state.phase !== 'play') return;
  const pHp = state.players.player.hero.hp;
  const aHp = state.players.ai.hero.hp;
  if (pHp <= 0 && aHp <= 0) { state.phase = 'lose'; }       // double-KO counts as a loss for the player
  else if (aHp <= 0) { state.phase = 'win'; }
  else if (pHp <= 0) { state.phase = 'lose'; }
  if (state.phase !== 'play') hook(state, 'gameEnd', state.phase);
}

// =====================================================================
// AI OPPONENT
// Greedy, single-action planner. aiNextAction() returns the next thing the
// AI wants to do; the UI applies it (reusing the same primitives) and calls
// again until it returns {kind:'end'}. Difficulty tunes HP (set at creation),
// lethal awareness, trade quality, and how often it blunders.
// =====================================================================

function threat(unit) { return unit.atk * 1.4 + unit.hp + (CARDS[unit.id].cost || 0); }
function effHp(unit) { return unit.shield ? unit.hp + 999 : unit.hp; } // shield ≈ needs two hits

export function aiNextAction(state) {
  if (state.phase !== 'play' || state.active !== 'ai') return { kind: 'end' };
  const diff = state.difficulty;
  const ai = state.players.ai, pl = state.players.player;

  // Easy AI occasionally acts carelessly: random legal action or an early pass.
  const sloppy = diff === 'easy' && state.rng.float() < 0.4;

  // ---- 1. Card plays ----
  const play = bestPlay(state, sloppy);
  if (play && !(sloppy && state.rng.float() < 0.3)) return play;

  // ---- 2. Attacks ----
  const attackers = ai.board.filter((u) => u.canAttack && !u.frozen && u.atk > 0);
  if (attackers.length > 0) {
    const guards = guardsOf(state, 'player');

    // Lethal: with no enemy guards, if we can swing enough to the face, do it.
    if (!sloppy && guards.length === 0) {
      const totalFace = attackers.reduce((s, u) => s + u.atk, 0);
      if (totalFace >= pl.hero.hp) {
        const a = attackers[0];
        return { kind: 'attack', attackerUid: a.uid, target: { side: 'player', hero: true } };
      }
    }

    const a = sloppy ? state.rng.pick(attackers) : pickAttacker(state, attackers, guards);
    const target = chooseTarget(state, a, guards, sloppy);
    if (target) return { kind: 'attack', attackerUid: a.uid, target };
  }

  return { kind: 'end' };
}

// Pick which attacker to act with first: prefer one that gets a clean kill.
function pickAttacker(state, attackers, guards) {
  let best = attackers[0], bestScore = -1e9;
  for (const a of attackers) {
    const t = chooseTarget(state, a, guards, false);
    const s = t ? targetValue(state, a, t) : -1e9;
    if (s > bestScore) { bestScore = s; best = a; }
  }
  return best;
}

function chooseTarget(state, attacker, guards, sloppy) {
  const pl = state.players.player;
  let candidates;
  if (guards.length > 0) candidates = guards.map((u) => ({ side: 'player', uid: u.uid }));
  else {
    candidates = pl.board.map((u) => ({ side: 'player', uid: u.uid }));
    candidates.push({ side: 'player', hero: true });
  }
  if (sloppy) return state.rng.pick(candidates);
  let best = null, bestScore = -1e9;
  for (const t of candidates) {
    const s = targetValue(state, attacker, t);
    if (s > bestScore) { bestScore = s; best = t; }
  }
  return best;
}

// How good is it for `attacker` to hit `target`?
function targetValue(state, attacker, target) {
  const ai = state.players.ai, pl = state.players.player;
  const boardAdv = ai.board.length - pl.board.length;
  if (target.hero) {
    // Face pressure; more attractive when we're ahead on board or the foe is low.
    return attacker.atk * (1 + (boardAdv > 0 ? 0.3 : 0)) + (pl.hero.hp <= attacker.atk ? 100 : 0);
  }
  const u = findUnit(state, target);
  if (!u) return -1e9;
  const kills = attacker.atk >= effHp(u);
  const dies = u.atk >= effHp(attacker);
  let v;
  if (kills && !dies) v = 6 + threat(u);                 // free removal
  else if (kills && dies) v = 2 + (threat(u) - threat(attacker)); // trade — good if they're bigger
  else if (!kills && !dies) v = 0.5 + attacker.atk * 0.2; // chip a wall down
  else v = -3 + threat(u) * 0.3;                          // we die without killing — usually bad
  // Prioritise clearing a Guard so the rest can go face.
  if (u.keywords.includes('Guard')) v += 2.5;
  return v;
}

// Choose the best card to play now (or null to stop playing).
function bestPlay(state, sloppy) {
  const ai = state.players.ai;
  let best = null, bestScore = 0.0001; // must beat ~0 to bother
  for (let i = 0; i < ai.hand.length; i++) {
    if (!canPlayCard(state, 'ai', i).ok) continue;
    const { score, target } = evalPlay(state, i);
    const jitter = sloppy ? state.rng.float() * 3 : 0;
    const s = score + jitter;
    if (s > bestScore) { bestScore = s; best = { kind: 'play', handIndex: i, target }; }
  }
  return best;
}

// Score a specific card play and, for targeted cards, pick its target.
function evalPlay(state, handIndex) {
  const ai = state.players.ai, pl = state.players.player;
  const inst = ai.hand[handIndex];
  const c = CARDS[inst.id];

  if (c.type === 'unit') {
    // Develop the board; value grows with stats and keywords. Bombs are great.
    let s = 2 + c.atk * 0.55 + c.hp * 0.45 + (c.cost >= 6 ? 3 : 0);
    if (c.keywords.includes('Guard') && anyThreat(pl)) s += 2;
    if (c.keywords.includes('Rush')) s += 1;
    if (c.keywords.includes('Shield')) s += 1;
    let target = null;
    if (c.battlecry) {
      const r = evalEffect(state, c.battlecry, inst.id);
      s += r.score; target = r.target;
    }
    return { score: s, target };
  }
  // Spell
  const r = evalEffect(state, c.effect, inst.id);
  return { score: r.score, target: r.target };
}

function anyThreat(player) { return player.board.some((u) => u.atk >= 3); }

// Score an effect (spell or battlecry) and choose its target.
function evalEffect(state, effect, cardId) {
  const ai = state.players.ai, pl = state.players.player;
  switch (effect.type) {
    case 'damage': {
      // Find the enemy unit we most want to hit; consider face if it's lethal/strong reach.
      let best = null, bestScore = -1e9;
      for (const u of pl.board) {
        const kills = effect.amount >= effHp(u);
        let s = kills ? 4 + threat(u) : effect.amount * 0.5;
        if (u.keywords.includes('Guard')) s += 1.5;
        if (u.shield) s -= 2;
        if (s > bestScore) { bestScore = s; best = { side: 'player', uid: u.uid }; }
      }
      // Blizzard-style reach: face if it would be lethal.
      const canFace = CARDS[cardId].target === 'anyTarget';
      if (canFace && pl.hero.hp <= effect.amount) return { score: 100, target: { side: 'player', hero: true } };
      if (best && bestScore > 1.5) return { score: bestScore, target: best };
      if (canFace) return { score: effect.amount * 0.35, target: { side: 'player', hero: true } };
      return { score: -5, target: null }; // hold removal if no worthwhile unit target
    }
    case 'damageAllEnemies': {
      const hit = pl.board.filter((u) => !u.shield);
      const kills = pl.board.filter((u) => effect.amount >= effHp(u)).length;
      return { score: kills * 3 + hit.length * 1.2 - 1, target: null };
    }
    case 'freeze': {
      let best = null, bestScore = -1e9;
      for (const u of pl.board.filter((x) => x.canAttack !== false || x.atk >= 3)) {
        const s = u.atk * 0.9;
        if (s > bestScore) { bestScore = s; best = { side: 'player', uid: u.uid }; }
      }
      return { score: best ? Math.max(1, bestScore) : -3, target: best };
    }
    case 'freezeAllEnemies': {
      const dangerous = pl.board.filter((u) => u.atk >= 2).length;
      return { score: dangerous >= 2 ? dangerous * 1.5 : -2, target: null };
    }
    case 'heal': {
      const miss = ai.hero.maxHp - ai.hero.hp;
      return { score: miss >= effect.amount ? 4 : miss >= 3 ? 1.5 : -4, target: null };
    }
    case 'draw': {
      return { score: ai.hand.length <= 4 ? 3 : ai.hand.length <= 6 ? 1 : -1, target: null };
    }
    case 'buffBoard': {
      const n = ai.board.filter((u) => effect.includeSelf || true).length;
      return { score: n >= 2 ? 1.5 + n * 1.2 : n === 1 ? -0.5 : -5, target: null };
    }
    default: return { score: 0, target: null };
  }
}
