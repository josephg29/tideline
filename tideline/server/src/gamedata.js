// Static game content for Tideline. Server-authoritative: the client only ever
// receives a read-only copy of this via GET /api/gamedata.
//
// All gold amounts are integers. All durations are milliseconds.

export const RARITIES = ['junk', 'common', 'uncommon', 'rare', 'legendary'];

// Representative base value per rarity tier. Individual species vary around these.
export const RARITY_BASE = {
  junk: 2,
  common: 64,
  uncommon: 200,
  rare: 720,
  legendary: 3200,
};

// 10 species (spec: 8–12). `base` is the gold value market prices fluctuate around.
export const SPECIES = {
  dock_minnow: { id: 'dock_minnow', name: 'Dock Minnow', emoji: '🐟', rarity: 'common', base: 56, blurb: 'Schools under every pier. The bread and butter of dock fishing.' },
  gray_mullet: { id: 'gray_mullet', name: 'Gray Mullet', emoji: '🐟', rarity: 'common', base: 64, blurb: 'Unbothered, moisturized, in its lane. Reliable seller.' },
  tide_sardine: { id: 'tide_sardine', name: 'Tide Sardine', emoji: '🐠', rarity: 'common', base: 72, blurb: 'Comes in with the tide, goes out in a crate.' },
  brackish_bass: { id: 'brackish_bass', name: 'Brackish Bass', emoji: '🐟', rarity: 'uncommon', base: 176, blurb: 'Lurks where river meets sea. Puts up a decent fight.' },
  copper_snapper: { id: 'copper_snapper', name: 'Copper Snapper', emoji: '🐠', rarity: 'uncommon', base: 200, blurb: 'Scales like old pennies. Chefs pay well for the color.' },
  moonlit_mackerel: { id: 'moonlit_mackerel', name: 'Moonlit Mackerel', emoji: '🐟', rarity: 'uncommon', base: 224, blurb: 'Only schools after dusk. Shimmers like spilled mercury.' },
  silver_kingfish: { id: 'silver_kingfish', name: 'Silver Kingfish', emoji: '🐡', rarity: 'rare', base: 680, blurb: 'The dockmaster swears one snapped his best line in \'09.' },
  ghost_eel: { id: 'ghost_eel', name: 'Ghost Eel', emoji: '🦈', rarity: 'rare', base: 760, blurb: 'Translucent, cold to the touch. Collectors want them alive.' },
  sunken_emperor: { id: 'sunken_emperor', name: 'Sunken Emperor', emoji: '🐋', rarity: 'legendary', base: 3040, blurb: 'Said to nest in a drowned throne room. A patient angler\'s crown.' },
  sweetfin_sovereign: { id: 'sweetfin_sovereign', name: 'Sweetfin Sovereign', emoji: '✨', rarity: 'legendary', base: 3360, blurb: 'The SWEET one. Gamblers whisper its name like a prayer.' },
};

// Junk is not a species and never trades on the market — instant-sell only, 2g flat.
export const JUNK_NAMES = ['Soggy Boot', 'Rusty Can', 'Tangled Kelp', 'Barnacled Plank', 'Cracked Buoy', 'Old Fishing Net'];

// Rods. Each rod's identity is its catch-table SHAPE; upgrades shift weights
// within the personality, never flatten it (design rule from brain/02-Systems/Rods.md).
// weights: relative % across junk/common/uncommon/rare/legendary GIVEN a catch happened.
// catchRate: probability a cast catches anything at all. castMs: server-enforced cooldown.
// pools: which species this rod can pull per rarity (rarity weight 0 => pool unreachable at that tier).
export const RODS = {
  basic: {
    id: 'basic', name: 'Basic Rod', emoji: '🎣', price: 0,
    blurb: 'High catch rate, mostly common fish and junk, small chance of uncommon.',
    pools: {
      common: ['dock_minnow', 'gray_mullet', 'tide_sardine'],
      uncommon: ['brackish_bass', 'copper_snapper'],
      rare: ['silver_kingfish'],
      legendary: [],
    },
    tiers: [
      { tier: 1, upgradeCost: 0, castMs: 4000, catchRate: 0.95, weights: { junk: 40, common: 52, uncommon: 8, rare: 0, legendary: 0 } },
      { tier: 2, upgradeCost: 1600, castMs: 3800, catchRate: 0.95, weights: { junk: 33, common: 55, uncommon: 11, rare: 1, legendary: 0 } },
      { tier: 3, upgradeCost: 5600, castMs: 3600, catchRate: 0.96, weights: { junk: 27, common: 58, uncommon: 13, rare: 2, legendary: 0 } },
    ],
  },
  steady: {
    id: 'steady', name: 'Steady Rod', emoji: '🪝', price: 6000,
    blurb: 'Balanced odds across common through rare. The professional\'s choice.',
    pools: {
      common: ['dock_minnow', 'gray_mullet'],
      uncommon: ['brackish_bass', 'copper_snapper', 'moonlit_mackerel'],
      rare: ['silver_kingfish', 'ghost_eel'],
      legendary: ['sunken_emperor'],
    },
    tiers: [
      { tier: 1, upgradeCost: 0, castMs: 5000, catchRate: 0.75, weights: { junk: 15, common: 50, uncommon: 27, rare: 7.5, legendary: 0.5 } },
      { tier: 2, upgradeCost: 9600, castMs: 4800, catchRate: 0.78, weights: { junk: 12, common: 45, uncommon: 31, rare: 11, legendary: 1 } },
      { tier: 3, upgradeCost: 32000, castMs: 4600, catchRate: 0.80, weights: { junk: 10, common: 40, uncommon: 34, rare: 14, legendary: 2 } },
    ],
  },
  gambler: {
    id: 'gambler', name: 'Gambler Rod', emoji: '🎰', price: 3200,
    blurb: 'Mostly junk and tiddlers, low catch rate — but sometimes, the SWEET one.',
    pools: {
      common: ['tide_sardine', 'dock_minnow'],
      uncommon: [],
      rare: ['ghost_eel'],
      legendary: ['sweetfin_sovereign'],
    },
    tiers: [
      { tier: 1, upgradeCost: 0, castMs: 6000, catchRate: 0.45, weights: { junk: 70, common: 25, uncommon: 0, rare: 2, legendary: 3 } },
      { tier: 2, upgradeCost: 7200, castMs: 5800, catchRate: 0.48, weights: { junk: 66, common: 26, uncommon: 0, rare: 3, legendary: 5 } },
      { tier: 3, upgradeCost: 24000, castMs: 5600, catchRate: 0.50, weights: { junk: 62, common: 25, uncommon: 0, rare: 4, legendary: 9 } },
    ],
  },
};

// Hired fishermen — the idle engine.
export const FISHERMEN = {
  maxCount: 3,
  hireCosts: [2800, 16000, 64000], // fisherman #1, #2, #3
  castIntervalMs: 45_000,          // ~1/9th the pace of an attentive manual caster
  offlineCapMs: 8 * 3600_000,      // spec: 8h offline accumulation cap
  // Hourly wage by assigned rod line + tier (~25% of that rod's expected hourly output),
  // so passive income scales its own standing gold sink.
  wages: {
    basic: [950, 1200, 1500],
    steady: [2300, 3100, 4100],
    gambler: [1250, 2050, 3500],
  },
  names: ['Old Maren', 'Salty Pete', 'Quiet Nils', 'Brackish Bo', 'Gull-eyed Greta', 'Two-hook Tomas'],
};

// Economy constants.
export const ECON = {
  startGold: 800,
  feeRate: 0.02,          // 2% market transaction fee, charged on seller proceeds (gold sink)
  instantSellRate: 0.8,   // NPC buyer pays 80% of current reference price
  junkValue: 2,           // junk instant-sells flat, never trades on the market
};

export const MARKET = {
  botTickMs: 5000,
  ladderBuyOffsets: [0.97, 0.93, 0.88],
  ladderSellOffsets: [1.03, 1.07, 1.12],
  ladderMaxPerSide: 3,
  ladderQtyMin: 3,
  ladderQtyMax: 8,
  noiseTradeChance: 0.35,
  noiseQtyMax: 4,
  fairDriftSigma: 0.006,   // per-tick random walk on bot fair value
  meanReversion: 0.02,     // pull of fair value back toward species base
  fairClamp: [0.6, 1.8],   // fair stays within this multiple of base
  staleBandPct: 0.16,      // bot orders further than this from fair get cancelled
  orderRateLimit: { count: 12, windowMs: 10_000 }, // per-player anti-script throttle
};

export function wageFor(rodLine, tier) {
  return FISHERMEN.wages[rodLine][tier - 1];
}

export function rodTierDef(line, tier) {
  return RODS[line].tiers[tier - 1];
}

// One luck roll against a rod tier's catch table.
// Returns { result: 'miss' } | { result: 'junk', junkName } | { result: 'catch', species }
export function rollCatch(line, tier, rng = Math.random) {
  const rod = RODS[line];
  const def = rodTierDef(line, tier);
  if (rng() > def.catchRate) return { result: 'miss' };
  // Weighted rarity pick — skip rarities whose pool is empty for this rod.
  const entries = Object.entries(def.weights).filter(
    ([rarity, w]) => w > 0 && (rarity === 'junk' || (rod.pools[rarity] || []).length > 0)
  );
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let roll = rng() * total;
  for (const [rarity, w] of entries) {
    roll -= w;
    if (roll <= 0) {
      if (rarity === 'junk') {
        return { result: 'junk', junkName: JUNK_NAMES[Math.floor(rng() * JUNK_NAMES.length)] };
      }
      const pool = rod.pools[rarity];
      return { result: 'catch', species: pool[Math.floor(rng() * pool.length)] };
    }
  }
  return { result: 'miss' }; // unreachable, defensive
}

// Payload the client is allowed to see (everything here is display/UX data).
export function publicGamedata() {
  return {
    rarities: RARITIES,
    rarityBase: RARITY_BASE,
    species: SPECIES,
    rods: RODS,
    fishermen: {
      maxCount: FISHERMEN.maxCount,
      hireCosts: FISHERMEN.hireCosts,
      castIntervalMs: FISHERMEN.castIntervalMs,
      offlineCapMs: FISHERMEN.offlineCapMs,
      wages: FISHERMEN.wages,
    },
    econ: ECON,
  };
}
