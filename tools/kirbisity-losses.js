// Kirbisity's losses, man by man: one battle of the order (factions.js optimal, its pyramid at the budget) against an enemy at the
// same silver, with every red man lost or fled recorded as he goes: his tier, how he went out (the physics' own event: bled out,
// knocked out cold, skull broken, killed by a cut or a point to a part, shot; or put down by the table, tableduel.js, in a large
// battle's far exchanges), what he was hit with and where (his last hits from the enemy, the bleeding each opened), whether he was
// mounted or unhorsed, down before, alone or outnumbered, his table strength. One JSON line a battle; tools/kirbisity-losses-table.js
// tabulates them.
// Usage: node tools/kirbisity-losses.js <enemy> [map = field] [seedFrom = 1] [seedTo = seedFrom]
//   enemies: knights france1525 tercio (made by hand to the budget), ming ottomans mongols japanese england empire (rolled).
// env: MIX ("alpha*1,beta*4,..." or "pyramid", the default here), DOC (JSON "path.to.key": value overrides of DOCTRINE), CAP (s),
//   KIT (JSON {"kind/setKey": patch}: merged over an outfit set's patch, to weigh a kit change before making it), PYR, DSTY, LANCER.
const repo = process.env.REPO || new URL('../', import.meta.url).href;
const { thinkAll } = await import(repo + 'src/ai.js');
const { advance, createWorld, seededRandom, concussionCapacity } = await import(repo + 'src/physics.js');
const { judgeBattle } = await import(repo + 'src/battleend.js');
const { customLevel, customUnitsOf, freshSide, settleBattle } = await import(repo + 'src/custombattle.js');
const { musterLevel } = await import(repo + 'src/muster.js');
const { armyPlaces, rankMan, randomArmy } = await import(repo + 'src/randomarmy.js');
const { armyCost, manCost } = await import(repo + 'src/armycost.js');
const { P } = await import(repo + 'src/body.js');
const { largeBattleOf, fightingStrength } = await import(repo + 'src/tableduel.js');
const { DOCTRINE } = await import(repo + 'src/doctrine.js');
const { outfitOf } = await import(repo + 'src/outfits.js');

const [enemy, map = 'field', fromArg = '1', toArg = fromArg] = process.argv.slice(2);
const MIX = process.env.MIX || 'pyramid';
const CAP = Number(process.env.CAP || 300);
const TRACE = process.env.TRACE === '1';
const BUDGET = Number(process.env.BUDGET || 0);

const { ORDER_WOMEN, ORDER_RANKS } = await import(repo + 'src/cast.js');
const { ARMIES } = await import(repo + 'src/scenarios.js');
if (process.env.WOMEN !== undefined) ORDER_WOMEN.share = Number(process.env.WOMEN);
// PYR: the pyramid's shares, as JSON (e.g. {"alpha":1,...,"lancer":8}); LANCER: {"horse":"steppe","weightKg":55}
if (process.env.PYR) ARMIES.optimal.pyramid = { ...ARMIES.optimal.pyramid, shares: JSON.parse(process.env.PYR), base: JSON.parse(process.env.PYR).lancer && !JSON.parse(process.env.PYR).epsilon ? 'lancer' : 'epsilon' };
if (process.env.DSTY) ARMIES.optimal.pyramid = { ...ARMIES.optimal.pyramid, styles: { pike: JSON.parse(process.env.DSTY) } };
if (process.env.LANCER) { const l = JSON.parse(process.env.LANCER); if (l.horse) ORDER_RANKS.lancer.horse = l.horse; if (l.weightKg) ORDER_RANKS.lancer.build.weightKg = l.weightKg; }
// KIT: {"kind/setKey": patch}: merged over the set's patch (protection.regions region by region) before any kit is read.
if (process.env.KIT) {
  const { OUTFIT_SETS } = await import(repo + 'src/outfitsets.js');
  const merge = (a, b) => { const o = { ...(a ?? {}) }; for (const [k, v] of Object.entries(b)) o[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(o[k], v) : v; return o; };
  for (const [id, patch] of Object.entries(JSON.parse(process.env.KIT))) {
    const [kind, key] = id.split('/');
    const set = OUTFIT_SETS[kind].find((s) => s.key === key);
    set.patch = merge(set.patch, patch); const live = (await import(repo + 'src/outfits.js')).setSpec(kind, key); const merged = merge(live, patch); for (const k of Object.keys(merged)) live[k] = merged[k];
  }
}
const overrides = JSON.parse(process.env.DOC || '{}');
for (const [path, value] of Object.entries(overrides)) {
  const keys = path.split('.');
  let at = DOCTRINE;
  for (const key of keys.slice(0, -1)) at = at[key];
  at[keys.at(-1)] = value;
}

// Factions rolled by the game at the budget.
const ROLLED = { ming: 'ming', ottomans: 'ottomans', mongols: 'mongols', japanese: 'japanese', england: 'england', empire: 'empire', swiss: 'swiss', ayyubids: 'ayyubids', jurchen: 'jurchen', han: 'han' };
// Armies made by hand to the budget, by shares of ranks: [army, rank, style, share].
const HAND = {
  france1525: [['france1525', 'gendarme', 'lance', 5], ['france1525', 'swiss', 'pike', 14], ['france1525', 'blackBand', 'pike', 10]],
  tercio: [['gonzalo', 'pike', 'pike', 10], ['gonzalo', 'arquebusier', 'matchlock', 7], ['gonzalo', 'rodelero', 'espadaRodela', 3]],
  knights: [['france1503', 'gendarme', 'lance', 1], ['france1415', 'knight', 'longsword', 1]],
};
const HAND_FACTION = { france1525: 'france', tercio: 'spain', knights: 'france' };

const tierOf = (inputs) => inputs?.pod ?? inputs?.rankUnit?.split('.')[1] ?? inputs?.rosterKey ?? '?';

function optimalCast(seed) {
  if (MIX === 'pyramid') {
    const army = randomArmy('optimal', { budget: BUDGET || 2500, random: seededRandom(seed * 13) });
    return army.cast;
  }
  const units = new Map(customUnitsOf('optimal').filter((unit) => unit.army === 'optimal').map((unit) => [unit.rank, unit]));
  const mix = MIX.split(',').map((part) => { const [rank, n] = part.split('*'); return [rank, Number(n)]; });
  const picked = mix.flatMap(([rank, n]) => Array.from({ length: n }, () => units.get(rank)));
  return picked.map((unit, index) => unit.make(index));
}

function handCast(spec, budget, seed) {
  const random = seededRandom(seed * 31);
  const cast = [];
  let spent = 0;
  for (let round = 0; spent < budget && round < 60; round += 1) {
    let added = false;
    for (const [army, rank, style, n] of spec) {
      for (let i = 0; i < n; i += 1) {
        const man = rankMan(army, rank, style, random);
        const price = manCost(man).total;
        if (spent + price > budget * 1.02) continue;
        spent += price; cast.push(man); added = true;
      }
    }
    if (!added) break;
  }
  return { cast, spent };
}

for (let seed = Number(fromArg); seed <= Number(toArg); seed += 1) {
  const redCastIn = optimalCast(seed);
  const cost = armyCost(redCastIn);
  const empty = customLevel({ map, factions: { red: 'optimal', blue: HAND_FACTION[enemy] ?? ROLLED[enemy] }, sides: { red: { men: [] }, blue: { men: [] } } });
  const redPlaces = armyPlaces(empty, 'red', redCastIn, { general: null, front: empty.formation.red.front });
  let level, redCast, blueCast, bluePlaces, blueCost;
  if (HAND[enemy]) {
    const made = handCast(HAND[enemy], cost, seed);
    level = empty; redCast = redCastIn; blueCast = made.cast; blueCost = made.spent;
    bluePlaces = armyPlaces(level, 'blue', blueCast, { general: null, front: level.formation.blue.front });
  } else {
    // The red men as units of the level (so the level's own cast makes them), the enemy rolled at the budget.
    const units = new Map(customUnitsOf('optimal').filter((unit) => unit.army === 'optimal').map((unit) => [unit.id, unit]));
    const red = { men: redCastIn.map((inputs, index) => ({ unit: units.get(inputs.rankUnit).id, at: redPlaces[index] })), formation: 'hand', general: null };
    const side = freshSide(map, ROLLED[enemy], 'blue', { budget: cost, tier: 0.5, seed: seed * 101 });
    const settled = settleBattle({ map, factions: { red: 'optimal', blue: ROLLED[enemy] }, sides: { red, blue: side }, lead: { corner: 'blue', index: 0 } });
    level = customLevel(settled);
    const casts = level.cast();
    redCast = MIX === 'pyramid' ? redCastIn : casts.red; blueCast = casts.blue; blueCost = armyCost(casts.blue);
    bluePlaces = settled.sides.blue.men.map((m) => m.at);
  }
  const setup = { cast: { red: redCast, blue: blueCast }, places: { red: redPlaces, blue: bluePlaces } };
  const mustered = musterLevel(level, setup);
  const entries = [...redCast.map((inputs) => ({ inputs, corner: 'red' })), ...blueCast.map((inputs) => ({ inputs, corner: 'blue' }))];
  const world = createWorld(entries, { seed, arena: mustered.arena, rules: mustered.rules, formation: mustered.formation, place: mustered.scene, climate: mustered.climate });
  world.largeBattle = largeBattleOf(world);
  world.perceiver = world.fighters.find((f) => f.corner === 'red').id;
  const harmOf = (f) => { let s = 0; for (const v of Object.values(f.damage ?? {})) s += typeof v === 'number' ? v : 0; return s + (f.bloodLost ?? 0) * 3; };
  const lastHarm = new Map();
  const harmBy = new Map(); // defender id -> Map(attacker id -> harm)
  const pos = (f) => [f.x[P.pelvis * 3], f.x[P.pelvis * 3 + 2]];
  let time = 0, decided = null;
  const t0 = Date.now();
  const trace = [];
  const contact = {};
  // Loss anatomy: every red man's hits taken, and a snapshot when he goes out or flees.
  const hist = new Map(); const ends = new Map(); const seen = new Set(); const losses = [];
  const prevBleed = new Map(); const prevVessels = new Map(); const wasMounted = new Map(); const unhorsed = new Set(); const prevState = new Map();
  for (const f of world.fighters) if (f.corner === 'red') wasMounted.set(f.id, f.mount != null);
  let evAt = 0;
  const HURT = new Set(['landed', 'shot', 'crash', 'trampled', 'trodden', 'impact', 'severed', 'broken', 'horseHit', 'legSevered']);
  const NOISE = new Set(['deflect', 'parry', 'clash', 'bladeBlock', 'nearMiss', 'blocked', 'glance', 'bump', 'collision']);
  const ENDS = new Set(['killed', 'knockout', 'bledOut', 'stopped', 'pinned', 'drowned', 'disabled']);
  const unitOf = (g) => g ? (g.body.inputs.rankUnit ?? g.body.inputs.rosterKey ?? g.body.inputs.name ?? '?') : '-';
  const kitOf = (g) => { try { const o = outfitOf(g.body.inputs); return o?.spec?.metal ?? o?.spec?.label ?? '?'; } catch { return '?'; } };
  const r2 = (v) => v === undefined || v === null ? undefined : Math.round(v * 100) / 100;
  while (time < CAP && !(decided !== null && time > decided + 15)) {
    advance(world, 0.1, (current, dt) => thinkAll(current, dt));
    time += 0.1;
    if (decided === null && judgeBattle(world)) decided = time;
    for (; evAt < world.events.length; evAt += 1) {
      const e = world.events[evAt];
      const who = e.defender ?? e.fighter;
      if (who === undefined || world.fighters[who]?.corner !== 'red') continue;
      if (e.kind === 'unhorsed') unhorsed.add(who);
      if (ENDS.has(e.kind) && e.fighter === who) { if (!ends.has(who)) ends.set(who, e); continue; }
      const a = world.fighters[e.attacker];
      if (!HURT.has(e.kind) && !(a && a.corner !== 'red')) continue;
      if (NOISE.has(e.kind)) continue;
      if ((e.kind === 'landed' || e.kind === 'blocked') && !(e.harm > 0.02 || e.cut || e.pierce || e.headDeltaV > 1 || e.effects?.length)) continue;
      const h = hist.get(who) ?? []; h.push({ t: r2(e.time), k: e.kind, by: a && a.corner !== 'red' ? unitOf(a) : (a ? 'red' : undefined), w: e.weapon, mode: e.mode, tg: e.target ?? e.part, harm: r2(e.harm), hdv: r2(e.headDeltaV), cut: e.cut ? 1 : undefined, pierce: e.pierce ? r2(e.pierce) : undefined, fx: e.effects?.slice(0, 3) }); if (h.length > 20) h.shift(); hist.set(who, h);
    }
    // Bleeding opened this tick: credited to his latest hit (a jump in his bleed rate past its clotting; a great vessel opened).
    for (const f of world.fighters) {
      if (f.corner !== 'red' || seen.has(f.id)) continue;
      const was = prevBleed.get(f.id) ?? 0; const now = f.bleed ?? 0;
      const vessels = f.vessels ? (Array.isArray(f.vessels) ? f.vessels.length : Object.keys(f.vessels).length || 1) : 0;
      const h = hist.get(f.id);
      if (h?.length && (now > was + 1e-6 || vessels > (prevVessels.get(f.id) ?? 0))) { const last = h.at(-1); last.bl = r2((last.bl ?? 0) + Math.max(0, now - was) * 1000) ; if (vessels > (prevVessels.get(f.id) ?? 0)) last.vessel = 1; }
      prevBleed.set(f.id, now); prevVessels.set(f.id, vessels);
    }
    for (const f of world.fighters) {
      if (f.corner !== 'red' || seen.has(f.id)) continue;
      const gone = f.fled || f.state === 'out';
      if (!gone) { prevState.set(f.id, f.state); continue; }
      seen.add(f.id);
      const [x, z] = pos(f);
      let foes = 0, friends = 0;
      for (const g of world.fighters) { if (g === f || g.state !== 'up' || g.fled) continue; const [gx, gz] = pos(g); if (Math.hypot(gx - x, gz - z) < 4) { if (g.corner === 'red') friends += 1; else foes += 1; } }
      const end = ends.get(f.id);
      const killer = world.fighters[end?.attacker ?? f.lastHitBy ?? f.lastWoundedBy];
      const trauma = {}; for (const [k, v] of Object.entries(f.trauma ?? {})) if (v > 0.05) trauma[k] = r2(v);
      losses.push({ id: f.id, tier: tierOf(f.body.inputs), t: r2(time), table: Boolean(f.tableStruck), str: Math.round(fightingStrength(f)), kStr: killer && killer.corner !== 'red' ? Math.round(fightingStrength(killer)) : undefined, fled: Boolean(f.fled), end: end?.kind ?? (f.fled ? 'fled' : '?'), why: end?.effects?.[0], killer: killer && killer.corner !== 'red' ? unitOf(killer) : undefined, killerW: killer && killer.corner !== 'red' ? killer.weapon?.kind : undefined, killerKit: killer && killer.corner !== 'red' ? kitOf(killer) : undefined,
        before: prevState.get(f.id), knockdowns: f.knockdowns, crawling: f.crawling || undefined, mounted0: wasMounted.get(f.id), mounted: f.mount != null, unhorsed: unhorsed.has(f.id), brace: Boolean(f.brace), foes, friends,
        conc: r2((f.concussion ?? 0) / concussionCapacity(f)), blood: r2(f.bloodLost ?? 0), gun: r2(f.gunshot ?? 0), trauma, broken: [...(f.broken ?? [])], severed: (f.severed ?? []).map((c) => c.side + c.joint), hits: hist.get(f.id) ?? [] });
    }
    for (const f of world.fighters) {
      const h = harmOf(f);
      const was = lastHarm.get(f.id) ?? 0;
      if (h > was + 1e-6) {
        const by = (f.bloodLost ?? 0) * 3 > (lastHarm.get(-1 - f.id) ?? 0) + 1e-6 && f.lastWoundedBy !== undefined ? f.lastWoundedBy : f.lastHitBy ?? f.lastWoundedBy;
        if (by !== undefined && world.fighters[by]?.corner !== f.corner) {
          const m = harmBy.get(f.id) ?? new Map(); m.set(by, (m.get(by) ?? 0) + h - was); harmBy.set(f.id, m);
        }
        lastHarm.set(f.id, h);
      }
      lastHarm.set(-1 - f.id, (f.bloodLost ?? 0) * 3);
    }
    if (Math.round(time * 10) % 5 === 0) {
      const blues = world.fighters.filter((f) => f.corner === 'blue' && f.state === 'up' && !f.fled).map(pos);
      for (const f of world.fighters) {
        if (f.corner !== 'red' || f.state !== 'up' || f.fled) continue;
        const [x, z] = pos(f);
        if (blues.some(([bx, bz]) => Math.abs(bx - x) < 2.5 && Math.hypot(bx - x, bz - z) < 2.5)) { const t = tierOf(f.body.inputs); contact[t] = (contact[t] ?? 0) + 0.5; }
      }
    }
    if (TRACE && Math.round(time * 10) % 100 === 0) {
      const row = { t: Math.round(time) };
      for (const tier of ['epsilon', 'shot', 'delta', 'beta', 'deltaShot']) {
        const men = world.fighters.filter((f) => f.corner === 'red' && f.state === 'up' && tierOf(f.body.inputs) === tier);
        if (!men.length) continue;
        let sum = 0; let spent = 0;
        for (const m of men) { const [x, z] = pos(m); let near = Infinity; for (const e of world.fighters) if (e.corner === 'blue' && e.state === 'up' && !e.fled) { const [ex, ez] = pos(e); near = Math.min(near, Math.hypot(ex - x, ez - z)); } sum += near; if (m.weapon?.spent) spent += 1; }
        row[tier] = `${(sum / men.length).toFixed(0)}m/${men.length}${tier === 'epsilon' ? ` spent${spent}` : ''}`;
      }
      const reds = world.fighters.filter((f) => f.corner === 'red' && f.state === 'up' && !f.mount);
      const blues = world.fighters.filter((f) => f.corner === 'blue' && f.state === 'up' && !f.fled);
      const mid = (men) => men.length ? men.reduce((s, m) => s + pos(m)[0], 0) / men.length : null;
      row.redX = mid(reds)?.toFixed(0); row.blueX = mid(blues)?.toFixed(0);
      trace.push(row);
    }
  }
  const res = { seed, enemy, map, winner: world.verdict?.winner ?? null, decided: decided && +decided.toFixed(1), cost: { red: Math.round(cost), blue: Math.round(blueCost) }, sides: {}, killsBy: {}, lost: {}, lostAll: {}, shots: {}, men: {} };
  for (const corner of ['red', 'blue']) {
    const men = world.fighters.filter((f) => f.corner === corner);
    res.sides[corner] = { men: men.length, out: men.filter((f) => f.state === 'out' && !f.fled).length, fled: men.filter((f) => f.fled).length };
  }
  for (const f of world.fighters) if (f.corner === 'red') { const t = tierOf(f.body.inputs); res.men[t] = (res.men[t] ?? 0) + 1; }
  // The enemy's elite: kit dearer than twice his side's middle man's (heavy horse, plate foot).
  res.eliteBy = {};
  const kits = world.fighters.filter((f) => f.corner === 'blue').map((f) => ({ id: f.id, kit: manCost(f.body.inputs).kit, plate: outfitOf(f.body.inputs).spec.metal === 'hardenedSteel' }));
  const middleKit = [...kits].sort((a, b) => a.kit - b.kit)[Math.floor(kits.length / 2)]?.kit ?? 0;
  const eliteIds = new Set(kits.filter((k) => k.plate || (k.kit >= 2 * middleKit && k.kit > 0)).map((k) => k.id));
  for (const f of world.fighters) {
    const down = f.state === 'out' && !f.fled;
    if (f.corner === 'red' && (down || f.fled)) { const t = tierOf(f.body.inputs); res.lostAll[t] = (res.lostAll[t] ?? 0) + 1; if (down) res.lost[t] = (res.lost[t] ?? 0) + 1; }
    if (f.corner !== 'blue' || !down) continue;
    // Credit: the man who did him the most harm.
    const m = harmBy.get(f.id);
    let best = null, most = -1;
    if (m) for (const [id, h] of m) if (h > most) { most = h; best = id; }
    const by = best === null ? world.fighters[f.lastHitBy ?? f.lastWoundedBy] : world.fighters[best];
    const t = by && by.corner === 'red' ? tierOf(by.body.inputs) : '?';
    res.killsBy[t] = (res.killsBy[t] ?? 0) + 1;
    if (eliteIds.has(f.id)) { res.eliteBy[t] = (res.eliteBy[t] ?? 0) + 1; }
  }
  res.elite = eliteIds.size;
  res.silver = { red: 0, blue: 0 }; for (const f of world.fighters) if (f.state === 'out' || f.fled) res.silver[f.corner] = (res.silver[f.corner] ?? 0) + Math.round(manCost(f.body.inputs).total);
  res.women = { men: world.fighters.filter((f) => f.corner === 'red' && f.body.inputs.sex === 'female').length, lost: world.fighters.filter((f) => f.corner === 'red' && f.body.inputs.sex === 'female' && (f.state === 'out' || f.fled)).length };
  for (const event of world.events) if (event.kind === 'shot' && world.fighters[event.attacker]?.corner === 'red') { const t = tierOf(world.fighters[event.attacker].body.inputs); res.shots[t] = (res.shots[t] ?? 0) + 1; }
  const alphas = world.fighters.filter((f) => f.corner === 'red' && tierOf(f.body.inputs) === 'alpha');
  res.alpha = { men: alphas.length, podCharges: world.events.filter((e) => e.kind === 'podCharge').length, alive: alphas.filter((f) => f.state === 'up' && !f.fled).length };
  res.contact = contact;
  res.losses = losses;
  res.wall = Math.round((Date.now() - t0) / 1000);
  if (TRACE) res.trace = trace;
  console.log(JSON.stringify(res));
}
