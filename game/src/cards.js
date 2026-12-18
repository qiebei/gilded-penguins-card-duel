// The 20-card Ice Court set: units and spells across four penguin factions.
// Each card is pure data; the engine (engine.js) interprets `effect`/`battlecry` descriptors,
// so this file has no engine dependency and is easy to balance.
//
// effect/battlecry schema:
//   { type, amount?, atk?, hp?, shield?, keyword? }
// target: 'none' | 'enemyUnit' | 'anyUnit' | 'anyTarget' | 'friendlyUnit'
// Effect types: damage, damageAllEnemies, heal, draw, buffBoard, buffUnit, freeze, freezeAllEnemies
//
// Keywords: Rush (attack the turn it is played), Guard (enemies must attack it first),
//           Shield (ignores the first damage taken), Frost is applied by effects (a frozen unit
//           cannot attack on its next turn).

export const CARDS = {
  // ---- Little Blue: cheap, swarm, utility spells ----
  blue_scout: {
    name: 'Tidewatch Scout', faction: 'LittleBlue', type: 'unit', rarity: 'common',
    cost: 1, atk: 1, hp: 2, keywords: ['Rush'], variant: 0,
    text: 'Rush. A quick raider that strikes the turn it lands.',
  },
  pebble_gifter: {
    name: 'Pebble Gifter', faction: 'LittleBlue', type: 'unit', rarity: 'common',
    cost: 2, atk: 2, hp: 2, keywords: [], variant: 1,
    battlecry: { type: 'draw', amount: 1 }, target: 'none',
    text: 'Battlecry: Draw a card. A courtship pebble, generously given.',
  },
  frostcaller: {
    name: 'Frostcaller', faction: 'LittleBlue', type: 'unit', rarity: 'rare',
    cost: 3, atk: 2, hp: 3, keywords: [], variant: 2,
    battlecry: { type: 'freeze' }, target: 'enemyUnit', keywordArt: 'Frost',
    text: 'Battlecry: Freeze an enemy minion. It cannot attack next turn.',
  },
  ice_shard: {
    name: 'Ice Shard', faction: 'LittleBlue', type: 'spell', rarity: 'common',
    cost: 1, variant: 0,
    effect: { type: 'damage', amount: 2 }, target: 'anyUnit',
    text: 'Deal 2 damage to a minion.',
  },
  frost_nova: {
    name: 'Frost Nova', faction: 'LittleBlue', type: 'spell', rarity: 'rare',
    cost: 2, variant: 1,
    effect: { type: 'freezeAllEnemies' }, target: 'none', keywordArt: 'Frost',
    text: 'Freeze all enemy minions.',
  },

  // ---- Gentoo: fast, aggressive, burn ----
  gentoo_darter: {
    name: 'Gentoo Darter', faction: 'Gentoo', type: 'unit', rarity: 'common',
    cost: 2, atk: 3, hp: 1, keywords: ['Rush'], variant: 0,
    text: 'Rush. Fastest flippers in the court — glass cannon.',
  },
  gentoo_raider: {
    name: 'Current Raider', faction: 'Gentoo', type: 'unit', rarity: 'rare',
    cost: 3, atk: 4, hp: 2, keywords: ['Rush'], variant: 1,
    text: 'Rush. Rides the cold current straight into the foe.',
  },
  gentoo_skirmisher: {
    name: 'Floe Skirmisher', faction: 'Gentoo', type: 'unit', rarity: 'common',
    cost: 4, atk: 4, hp: 4, keywords: [], variant: 2,
    text: 'A dependable line-fighter of the Gentoo flock.',
  },
  blizzard: {
    name: 'Blizzard', faction: 'Gentoo', type: 'spell', rarity: 'rare',
    cost: 4, variant: 1,
    effect: { type: 'damage', amount: 4 }, target: 'anyTarget',
    text: 'Deal 4 damage to any character.',
  },
  avalanche: {
    name: 'Avalanche Matriarch', faction: 'Gentoo', type: 'unit', rarity: 'legendary',
    cost: 7, atk: 7, hp: 6, keywords: [], variant: 3,
    battlecry: { type: 'damageAllEnemies', amount: 3 }, target: 'none',
    text: 'Battlecry: Deal 3 damage to all enemy minions.',
  },

  // ---- Chinstrap: martial, Guard walls, buffs ----
  chin_sentry: {
    name: 'Chinstrap Sentry', faction: 'Chinstrap', type: 'unit', rarity: 'common',
    cost: 2, atk: 1, hp: 4, keywords: ['Guard'], variant: 0,
    text: 'Guard. Holds the line so softer birds may strike.',
  },
  glacier_warden: {
    name: 'Glacier Warden', faction: 'Chinstrap', type: 'unit', rarity: 'rare',
    cost: 3, atk: 2, hp: 5, keywords: ['Guard'], variant: 1,
    text: 'Guard. A wall of ice-hardened feathers.',
  },
  tundra_colossus: {
    name: 'Tundra Colossus', faction: 'Chinstrap', type: 'unit', rarity: 'epic',
    cost: 6, atk: 6, hp: 7, keywords: ['Guard'], variant: 2,
    text: 'Guard. The immovable heart of the Chinstrap vanguard.',
  },
  war_banner: {
    name: 'War Banner', faction: 'Chinstrap', type: 'spell', rarity: 'rare',
    cost: 3, variant: 1,
    effect: { type: 'buffBoard', atk: 2, hp: 1 }, target: 'none',
    text: 'Give your minions +2/+1.',
  },

  // ---- Emperor: royal, premium stats, control ----
  emperor_squire: {
    name: 'Emperor Squire', faction: 'Emperor', type: 'unit', rarity: 'common',
    cost: 2, atk: 2, hp: 3, keywords: [], variant: 0,
    text: 'A loyal squire of the Ice Court.',
  },
  emperor_knight: {
    name: 'Emperor Knight', faction: 'Emperor', type: 'unit', rarity: 'rare',
    cost: 4, atk: 4, hp: 4, keywords: ['Shield'], variant: 1,
    keywordArt: 'Shield',
    text: 'Shield. Ignores the first damage it takes.',
  },
  royal_champion: {
    name: 'Royal Champion', faction: 'Emperor', type: 'unit', rarity: 'epic',
    cost: 5, atk: 5, hp: 5, keywords: ['Shield', 'Rush'], variant: 2,
    keywordArt: 'Shield',
    text: 'Rush, Shield. Charges in, shrugging off the first blow.',
  },
  ice_herald: {
    name: 'Ice Herald', faction: 'Emperor', type: 'unit', rarity: 'epic',
    cost: 4, atk: 3, hp: 4, keywords: [], variant: 3,
    battlecry: { type: 'buffBoard', atk: 1, hp: 1 }, target: 'none',
    text: 'Battlecry: Give your other minions +1/+1.',
  },
  empress_aurelia: {
    name: 'Empress Aurelia', faction: 'Emperor', type: 'unit', rarity: 'legendary',
    cost: 8, atk: 8, hp: 8, keywords: [], variant: 4,
    battlecry: { type: 'buffBoard', atk: 2, hp: 2, shield: true, includeSelf: true }, target: 'none',
    text: 'Battlecry: Give your minions +2/+2 and Shield.',
  },
  royal_feast: {
    name: 'Royal Feast', faction: 'Emperor', type: 'spell', rarity: 'common',
    cost: 2, variant: 0,
    effect: { type: 'heal', amount: 6 }, target: 'none',
    text: 'Restore 6 Health to your hero.',
  },
  crest_call: {
    name: 'Crest Call', faction: 'Emperor', type: 'spell', rarity: 'common',
    cost: 3, variant: 1,
    effect: { type: 'draw', amount: 2 }, target: 'none',
    text: 'Draw 2 cards.',
  },
};

// A balanced duel deck (28 cards) drawn from across the factions; both players use it.
export const DECK_LIST = [
  'blue_scout', 'blue_scout',
  'gentoo_darter', 'gentoo_darter',
  'chin_sentry', 'chin_sentry',
  'emperor_squire', 'emperor_squire',
  'ice_shard', 'ice_shard',
  'pebble_gifter',
  'gentoo_raider', 'gentoo_raider',
  'glacier_warden',
  'frostcaller',
  'royal_feast',
  'war_banner',
  'crest_call',
  'emperor_knight', 'emperor_knight',
  'blizzard',
  'gentoo_skirmisher',
  'frost_nova',
  'ice_herald',
  'tundra_colossus',
  'royal_champion',
  'avalanche',
  'empress_aurelia',
];

export function cardById(id) { return CARDS[id]; }
