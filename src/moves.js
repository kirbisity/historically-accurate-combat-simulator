// Fighting styles and their moves. A move is data: which limb strikes, the
// path its target takes, how the trunk turns and leans, what it costs, and
// how much of the body's mass is behind it. The physics executes it with the
// fighter's own muscles, so a kick is as fast as that leg can make it.

// The striking limb's local path is built from the aim point (the target on
// the opponent, in the attacker's frame: x forward, y up, z left) and the
// limb's side (+1 left, -1 right). Each path returns the targets it drives.
export const MOVES = {
  // Punches.
  jab: { kind: 'strike', limb: 'lHand', path: 'straight', windup: 0, extendUntil: 0.2, duration: 0.34, twist: 0.12, shift: 0.05, cost: 0.012, mass: { arm: 0.55 }, rotation: 0.85, zones: ['head', 'body'], reach: 'arm' },
  cross: { kind: 'strike', limb: 'rHand', path: 'straight', windup: 0, extendUntil: 0.26, duration: 0.44, twist: -0.85, shift: 0.06, cost: 0.02, mass: { arm: 0.6, body: 0.012 }, rotation: 1, zones: ['head', 'body'], reach: 'arm' },
  hook: { kind: 'strike', limb: 'lHand', path: 'hook', windup: 0.09, extendUntil: 0.3, duration: 0.48, twist: 0.45, shift: 0.02, cost: 0.024, mass: { arm: 0.6, body: 0.01 }, rotation: 1.35, zones: ['head', 'body'], reach: 'close' },
  uppercut: { kind: 'strike', limb: 'rHand', path: 'upper', windup: 0.08, extendUntil: 0.28, duration: 0.46, twist: -0.55, dip: 0.02, cost: 0.024, mass: { arm: 0.6, body: 0.01 }, rotation: 1.25, zones: ['head', 'body'], reach: 'close' },
  // Elbows: short, sharp, cutting; the forearm folds and the point leads.
  elbow: { kind: 'strike', limb: 'rElbow', path: 'elbow', windup: 0.09, extendUntil: 0.26, duration: 0.44, twist: -1.25, shift: 0.07, cost: 0.02, mass: { arm: 0.75, body: 0.02 }, rotation: 1.3, cuts: true, zones: ['head'], reach: 'close' },
  upElbow: { kind: 'strike', limb: 'lElbow', path: 'upElbow', windup: 0.05, extendUntil: 0.22, duration: 0.4, twist: 0.3, shift: 0.04, cost: 0.02, mass: { arm: 0.7, body: 0.018 }, rotation: 1.25, cuts: true, zones: ['head'], reach: 'close' },
  // Knee: driven up and forward with the hips.
  knee: { kind: 'strike', limb: 'rKnee', path: 'knee', windup: 0.06, extendUntil: 0.3, duration: 0.55, twist: -0.3, shift: 0.05, lean: -0.1, cost: 0.03, mass: { leg: 0.5, body: 0.05 }, rotation: 0.9, zones: ['body', 'head'], reach: 'close' },
  // Kicks: chamber, then the shin or foot swings or drives through.
  roundhouse: { kind: 'strike', limb: 'rFoot', path: 'roundhouse', windup: 0.12, extendUntil: 0.36, duration: 0.7, twist: -1.25, lean: -0.22, cost: 0.04, mass: { leg: 0.55, body: 0.025 }, rotation: 1.45, zones: ['body', 'head'], reach: 'leg' },
  lowKick: { kind: 'strike', limb: 'rFoot', path: 'roundhouse', windup: 0.1, extendUntil: 0.32, duration: 0.62, twist: -1.1, lean: -0.12, cost: 0.03, mass: { leg: 0.55, body: 0.02 }, rotation: 1, zones: ['legs'], reach: 'leg' },
  teep: { kind: 'strike', limb: 'lFoot', path: 'teep', windup: 0.14, extendUntil: 0.34, duration: 0.6, twist: 0.1, lean: -0.18, cost: 0.03, mass: { leg: 0.45, body: 0.12 }, rotation: 0.5, push: true, zones: ['body'], reach: 'leg' },
  // Sumo: open-hand thrusts to the chest (tsuppari), a two-handed drive
  // with the legs behind it (oshi). An open palm spreads the blow over a
  // longer contact (`contactSeconds`) and harms little (`harm`); the push
  // is the point: momentum into the man's balance.
  // `shove`: while the hands are on him, the legs keep driving (share of the drive).
  tsuppariL: { kind: 'strike', limb: 'lHand', path: 'straight', windup: 0, extendUntil: 0.2, duration: 0.34, twist: 0.25, shift: 0.07, cost: 0.014, mass: { arm: 0.65, body: 0.04 }, rotation: 0.4, push: true, shove: 0.6, harm: 0.35, contactSeconds: 0.03, zones: ['body', 'head'], reach: 'arm' },
  tsuppariR: { kind: 'strike', limb: 'rHand', path: 'straight', windup: 0, extendUntil: 0.22, duration: 0.36, twist: -0.3, shift: 0.07, cost: 0.014, mass: { arm: 0.65, body: 0.04 }, rotation: 0.4, push: true, shove: 0.6, harm: 0.35, contactSeconds: 0.03, zones: ['body', 'head'], reach: 'arm' },
  oshi: { kind: 'strike', limb: 'rHand', path: 'pushBoth', windup: 0.08, extendUntil: 0.36, duration: 0.6, twist: 0, shift: 0.12, lean: 0.25, dip: 0.03, step: 1.4, cost: 0.03, mass: { arm: 1.2, body: 0.14 }, rotation: 0.2, push: true, shove: 1.2, harm: 0.2, contactSeconds: 0.05, zones: ['body'], reach: 'arm' },
  // A pistol shot (path 'aim'): the arm comes up and out along the line to
  // the target, tracking it, and the round goes at `fireAt` down the
  // barrel's line as it really is then; the arm comes back down after.
  shoot: { kind: 'strike', limb: 'rHand', path: 'aim', windup: 0.3, fireAt: 0.34, quickFireAt: 0.12, extendUntil: 0.42, duration: 0.62, twist: -0.25, shift: 0.02, cost: 0.003, mass: { arm: 0.3 }, rotation: 0.5, zones: ['body', 'head', 'legs'], reach: 'gun' },
  // A matchlock shot (path 'aim'): the stock up to the cheek, the long
  // barrel slow to come onto the mark and settle; the trigger lowers the
  // match, and the charge goes a moment later (MATCHLOCK.hangFire).
  // One barrel of the three-eyed gun: held at the hip, a quick aim, the
  // match to the touch-hole.
  fireVolley: { kind: 'strike', limb: 'rHand', path: 'aim', windup: 0.35, fireAt: 0.45, quickFireAt: 0.25, extendUntil: 0.6, duration: 0.8, twist: -0.15, shift: 0.02, cost: 0.004, mass: { arm: 0.5 }, rotation: 0.4, zones: ['body', 'head', 'legs'], reach: 'gun' },
  // The AR-15: up from low ready, the dot on him, a shot (about half a second); fired the moment the gun stops on the mark.
  fireRifle: { kind: 'strike', limb: 'rHand', path: 'aim', windup: 0.3, fireAt: 0.55, quickFireAt: 0.3, extendUntil: 0.6, duration: 0.68, twist: -0.2, shift: 0.02, cost: 0.002, mass: { arm: 0.5 }, rotation: 0.4, zones: ['body', 'head', 'legs'], reach: 'gun' },
  // The pump: aim and fire, then rack the slide back and forward for the next shell.
  firePump: { kind: 'strike', limb: 'rHand', path: 'aim', windup: 0.3, fireAt: 0.34, quickFireAt: 0.2, extendUntil: 0.5, duration: 1.0, twist: -0.2, shift: 0.02, cost: 0.004, mass: { arm: 0.5 }, rotation: 0.4, zones: ['body', 'head', 'legs'], reach: 'gun' },
  fireLong: { kind: 'strike', limb: 'rHand', path: 'aim', windup: 0.7, fireAt: 0.95, quickFireAt: 0.45, extendUntil: 1.1, duration: 1.4, twist: -0.2, shift: 0.02, cost: 0.004, mass: { arm: 0.5 }, rotation: 0.4, zones: ['body', 'head', 'legs'], reach: 'gun' },
  // A spinning kick (taekwondo's dwi huryeo chagi): the body turns most of
  // the way round, back to him, before the heel whips through: a big swing
  // of mass and a long, open windup.
  spinKick: { kind: 'strike', limb: 'rFoot', path: 'roundhouse', windup: 0.24, extendUntil: 0.5, duration: 0.95, twist: -2.1, lean: -0.3, cost: 0.06, mass: { leg: 0.62, body: 0.05 }, rotation: 1.65, zones: ['head', 'body'], reach: 'leg' },
  // Jeet kune do's lead: the straight lead from the strong side forward, the step behind it (the fencer's lunge), quicker
  // than a jab and with more of the body; the finger jab at the eyes (harm little, the flinch the point); the side kick
  // and the low stop kick into an incoming knee from the lead leg, the longest weapons on the shortest line.
  straightLead: { kind: 'strike', limb: 'lHand', path: 'straight', windup: 0, extendUntil: 0.17, duration: 0.3, twist: 0.2, shift: 0.09, step: 0.5, cost: 0.014, mass: { arm: 0.6, body: 0.02 }, rotation: 0.9, zones: ['head', 'body'], reach: 'arm' },
  fingerJab: { kind: 'strike', limb: 'lHand', path: 'straight', windup: 0, extendUntil: 0.15, duration: 0.28, twist: 0.1, shift: 0.07, cost: 0.01, mass: { arm: 0.35 }, rotation: 0.6, harm: 0.3, zones: ['head'], reach: 'arm' },
  sideKick: { kind: 'strike', limb: 'lFoot', path: 'teep', windup: 0.1, extendUntil: 0.3, duration: 0.56, twist: 0.6, lean: -0.26, cost: 0.035, mass: { leg: 0.55, body: 0.14 }, rotation: 0.6, push: true, zones: ['body'], reach: 'leg' },
  stopKick: { kind: 'strike', limb: 'lFoot', path: 'teep', windup: 0.04, extendUntil: 0.2, duration: 0.42, twist: 0.3, lean: -0.1, cost: 0.02, mass: { leg: 0.4, body: 0.08 }, rotation: 0.5, push: true, zones: ['legs'], reach: 'leg' },
  // Tai chi's push (an): both palms from the hips, the whole body behind them, rooted.
  taichiPush: { kind: 'strike', limb: 'rHand', path: 'pushBoth', windup: 0.18, extendUntil: 0.42, duration: 0.7, twist: 0, shift: 0.1, lean: 0.12, dip: 0.04, step: 0.6, cost: 0.02, mass: { arm: 0.9, body: 0.12 }, rotation: 0.2, push: true, shove: 0.9, harm: 0.15, contactSeconds: 0.06, zones: ['body'], reach: 'arm' },
  // A palm strike, open hand, short and soft (harm), more push than blow.
  palm: { kind: 'strike', limb: 'rHand', path: 'straight', windup: 0.06, extendUntil: 0.24, duration: 0.42, twist: -0.35, shift: 0.06, cost: 0.014, mass: { arm: 0.6, body: 0.05 }, rotation: 0.45, push: true, harm: 0.45, contactSeconds: 0.025, zones: ['body', 'head'], reach: 'arm' },
  // Loosing an arrow (path 'aim', the bow's): the bow arm up on the mark,
  // the string drawn to the cheek, and loosed; quicker from a bow held up.
  loose: { kind: 'strike', limb: 'lHand', path: 'aim', windup: 0.5, fireAt: 0.62, quickFireAt: 0.5, extendUntil: 0.75, duration: 0.95, twist: -0.1, shift: 0, cost: 0.006, mass: { arm: 0.2 }, rotation: 0.3, zones: ['body', 'head', 'legs'], reach: 'gun' },
  // Weapon moves (path 'blade'): the main hand and the blade follow a path
  // from `from` to `to` (hand in heights, local; dir where the weapon points),
  // bent through the aim; `grip` says whether both hands hold it. A thrust
  // drives the point along the line to the aim instead, the legs driving
  // in behind it at `step` × footwork speed. `mid` is where the
  // blade points as it passes through the aim. `sweep`: the swing
  // carries on through, so it can take more than one man.
  // Katana: cut from an upright guard, two hands always.
  shomen: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.02, 0.98, -0.02], dir: [-0.65, 0.75, 0] }, mid: [0.9, 0.3, 0], to: { hand: [0.3, 0.5, 0], dir: [0.5, -0.85, 0] }, windup: 0.14, extendUntil: 0.36, duration: 0.72, twist: -0.15, lean: 0.14, shift: 0.07, cost: 0.03, mass: { arm: 0.6, body: 0.03 }, rotation: 0.8, zones: ['head'], reach: 'weapon' },
  kesagiri: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.02, 0.92, -0.15], dir: [-0.4, 0.7, -0.6] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.27, 0.42, 0.18], dir: [0.45, -0.7, 0.55] }, windup: 0.14, extendUntil: 0.36, duration: 0.72, twist: -0.5, lean: 0.12, shift: 0.06, cost: 0.03, mass: { arm: 0.6, body: 0.03 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  gyakuKesa: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.05, 0.9, 0.12], dir: [-0.4, 0.7, 0.6] }, mid: [0.9, 0.15, -0.1], to: { hand: [0.27, 0.42, -0.2], dir: [0.45, -0.7, -0.55] }, windup: 0.14, extendUntil: 0.36, duration: 0.72, twist: 0.4, lean: 0.12, shift: 0.06, cost: 0.03, mass: { arm: 0.6, body: 0.03 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  yokogiri: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', sweep: true, from: { hand: [0.04, 0.68, -0.26], dir: [-0.2, 0.12, -1] }, mid: [1, 0.05, 0], to: { hand: [0.2, 0.66, 0.26], dir: [0.15, 0.05, 1] }, windup: 0.13, extendUntil: 0.36, duration: 0.7, twist: -0.75, lean: 0.06, shift: 0.04, cost: 0.03, mass: { arm: 0.6, body: 0.035 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  kiriage: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.14, 0.4, -0.18], dir: [0.4, -0.6, -0.6] }, mid: [0.9, 0.1, 0], to: { hand: [0.12, 0.86, 0.12], dir: [0.3, 0.8, 0.5] }, windup: 0.12, extendUntil: 0.34, duration: 0.68, twist: 0.3, lean: 0.04, shift: 0.04, cost: 0.028, mass: { arm: 0.55, body: 0.025 }, rotation: 0.8, zones: ['body'], reach: 'weapon' },
  tsuki: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [0.12, 0.6, 0], dir: [1, 0.2, 0] }, windup: 0.08, extendUntil: 0.32, duration: 0.55, twist: -0.1, lean: 0.16, shift: 0.1, depth: 0.25, step: 1.6, cost: 0.025, mass: { arm: 0.6, body: 0.05 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  // Two swords (nitō, Musashi's Niten Ichi-ryū): the katana in the right hand
  // alone (katate: `grip` one) — the same cuts, shorter and quicker, only the
  // arm behind them (mass.arm, no body); the wakizashi in the left, shorter
  // and quicker again. Each blade's moves are its own hand's (`limb`); the
  // left's are the right's mirrored across the body (below).
  kataShomen: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.02, 0.96, -0.1], dir: [-0.6, 0.75, 0] }, mid: [0.9, 0.3, 0], to: { hand: [0.3, 0.5, -0.02], dir: [0.5, -0.85, 0] }, windup: 0.11, extendUntil: 0.31, duration: 0.6, twist: -0.25, lean: 0.12, shift: 0.06, cost: 0.022, mass: { arm: 0.6 }, rotation: 0.8, zones: ['head'], reach: 'weapon' },
  kataKesa: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.0, 0.9, -0.2], dir: [-0.45, 0.7, -0.55] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.28, 0.45, 0.14], dir: [0.45, -0.7, 0.55] }, windup: 0.1, extendUntil: 0.3, duration: 0.58, twist: -0.55, lean: 0.1, shift: 0.05, cost: 0.022, mass: { arm: 0.6 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  kataGyaku: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.08, 0.86, -0.02], dir: [-0.4, 0.7, 0.6] }, mid: [0.9, 0.15, -0.1], to: { hand: [0.28, 0.45, -0.26], dir: [0.45, -0.7, -0.55] }, windup: 0.1, extendUntil: 0.3, duration: 0.58, twist: 0.2, lean: 0.1, shift: 0.05, cost: 0.022, mass: { arm: 0.55 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  kataYoko: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', sweep: true, from: { hand: [0.04, 0.68, -0.28], dir: [-0.2, 0.12, -1] }, mid: [1, 0.05, 0], to: { hand: [0.22, 0.66, 0.2], dir: [0.15, 0.05, 1] }, windup: 0.1, extendUntil: 0.31, duration: 0.6, twist: -0.7, lean: 0.06, shift: 0.04, cost: 0.022, mass: { arm: 0.6 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  kataTsuki: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.14, 0.62, -0.1], dir: [1, 0.2, 0] }, windup: 0.06, extendUntil: 0.28, duration: 0.5, twist: -0.45, lean: 0.14, shift: 0.09, depth: 0.25, step: 1.6, cost: 0.02, mass: { arm: 0.6 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  // The wakizashi's low cut, at the legs: across from the left, under his guard.
  wakiLow: { kind: 'strike', limb: 'lHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.06, 0.72, 0.24], dir: [-0.3, 0.7, 0.5] }, mid: [0.8, -0.45, -0.1], to: { hand: [0.3, 0.34, -0.06], dir: [0.4, -0.7, -0.4] }, windup: 0.08, extendUntil: 0.27, duration: 0.5, twist: 0.4, lean: 0.16, dip: 0.04, shift: 0.05, cost: 0.018, mass: { arm: 0.6 }, rotation: 0.8, zones: ['legs'], reach: 'weapon' },
  // The beat (uchi-otoshi): the wakizashi struck down across his blade to
  // knock it off the line, and the katana into the gap a moment behind it
  // (`with`: the other hand's move, `withDelay` s later; the move lasts
  // until both are done). Aimed at his blade (`zones` blade); if he has none, at him.
  wakiBeat: { kind: 'strike', limb: 'lHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.1, 0.8, 0.16], dir: [0.1, 0.9, -0.3] }, mid: [0.6, -0.35, -0.7], to: { hand: [0.3, 0.52, 0.0], dir: [0.5, -0.7, -0.45] }, windup: 0.05, extendUntil: 0.2, duration: 0.42, twist: 0.3, lean: 0.08, shift: 0.05, cost: 0.032, mass: { arm: 0.6 }, rotation: 0.6, zones: ['blade'], reach: 'weapon', with: 'kataTsuki', withDelay: 0.1, contactAt: 0.5 },
  // Long sword: two hands for the cuts (the middle cut sweeps), one for the lunge.
  oberhau: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.0, 0.94, -0.16], dir: [-0.45, 0.65, -0.6] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.27, 0.42, 0.18], dir: [0.45, -0.7, 0.55] }, windup: 0.16, extendUntil: 0.4, duration: 0.78, twist: -0.5, lean: 0.12, shift: 0.07, cost: 0.034, mass: { arm: 0.6, body: 0.035 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  zwerchhau: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', sweep: true, from: { hand: [0.03, 0.72, -0.28], dir: [-0.25, 0.15, -1] }, mid: [1, 0.05, 0], to: { hand: [0.2, 0.68, 0.28], dir: [0.15, 0.05, 1] }, windup: 0.16, extendUntil: 0.42, duration: 0.8, twist: -0.8, lean: 0.06, shift: 0.05, cost: 0.036, mass: { arm: 0.6, body: 0.04 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon' },
  unterhau: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.14, 0.4, -0.2], dir: [0.4, -0.6, -0.6] }, mid: [0.9, 0.1, 0], to: { hand: [0.12, 0.86, 0.12], dir: [0.3, 0.8, 0.5] }, windup: 0.14, extendUntil: 0.38, duration: 0.74, twist: 0.3, lean: 0.04, shift: 0.04, cost: 0.03, mass: { arm: 0.55, body: 0.03 }, rotation: 0.8, zones: ['body'], reach: 'weapon' },
  lunge: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.1, 0.62, -0.08], dir: [1, 0.15, 0] }, windup: 0.1, extendUntil: 0.36, duration: 0.62, twist: -0.6, lean: 0.2, shift: 0.15, depth: 0.25, step: 2.4, cost: 0.03, mass: { arm: 0.6, body: 0.05 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  // The half-sword thrust (`half`: the left hand on the middle of the blade, weapons.js `halfSword`; physics.js halfGripped):
  // from the half-sword's high guard, the right hand over the head and the point down at him, the point driven down and in
  // along the line to a gap (his throat under the bevor, his armpit, the sights) by both arms with the trunk leaning in and
  // dropping behind it, a short step under him (`step`, a third less than a lunge's: the feet are close at this range). Laid
  // in by the hand on the blade, it finds the gap as a point placed does (`placed`, as a finisher's), not as one thrown from a
  // metre out. Not in any style's `attacks`: ai.js takes it up only at the half-sword (AI.halfSword).
  halfSword: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', half: true, placed: 0.8, from: { hand: [0.02, 1.04, -0.08], dir: [0.72, -0.69, 0.02] }, windup: 0.22, extendUntil: 0.46, duration: 0.82, twist: 0.3, lean: 0.12, dip: 0.03, shift: 0.08, depth: 0.16, step: 0.8, extendShare: 0.6, cost: 0.03, mass: { arm: 0.85, body: 0.22 }, rotation: 0.4, zones: ['throat', 'sights', 'armpit'], reach: 'close' },
  // The same thrust from the half-sword's low guard (weapons.js `halfSword.low`: Ringeck's first guard, the hilt at the right
  // hip): the point laid on the line from the hip to its mark and driven up along it, so it rises under his bevor into the
  // throat, under the arm into the armpit, under the fauld into the groin or into the inside of his thigh (the gaps below
  // the high guard's reach; no sights from below). The step and the arms as the high thrust's; the trunk leaning in over it.
  halfSwordLow: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', half: true, placed: 0.8, from: { hand: [0.02, 0.52, -0.15], dir: [0.8, 0.58, 0.14] }, windup: 0.22, extendUntil: 0.46, duration: 0.82, twist: 0.3, lean: 0.14, dip: 0.02, shift: 0.08, depth: 0.16, step: 0.8, extendShare: 0.6, cost: 0.03, mass: { arm: 0.85, body: 0.22 }, rotation: 0.4, zones: ['throat', 'armpit', 'groin', 'thigh'], reach: 'close' },
  // The murder-stroke made by the AI (Mordschlag, Mordhau): the mordhau art (`artMordhau`, below) as a plain blow, not an art,
  // with no blood up behind it: the hips wound less (`coil`) and the body turned in less, at a plain blow's cost. Taken up in
  // the armoured fight only (ai.js AI.halfSword: after a won bind, from the half-sword), where its blunt blow on the helm gets
  // more through than a point that would glance; in no style's `attacks`. The hands go back to the grip for it (physics.js
  // halfGripped: in this model the hilt is swung from the grip, artMordhau's note).
  mordschlag: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', hilt: 'cross', from: { hand: [-0.1, 1.05, 0.18], dir: [0.6, -0.8, 0] }, mid: [-0.6, 0.5, 0], to: { hand: [0.4, 0.8, 0.18], dir: [-0.3, 0.95, 0] }, windup: 0.3, extendUntil: 0.5, duration: 0.95, twist: -0.9, coil: 0.3, lean: 0.16, dip: 0.08, shift: 0.1, step: 2.2, stepLead: 0.04, range: 0.6, meet: 0.6, cost: 0.05, mass: { arm: 0.85, body: 0.22 }, rotation: 1.2, zones: ['head'], reach: 'close' },
  // Police baton: forehand strikes high and low, and a short jab with the tip.
  overhand: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [-0.02, 0.92, -0.2], dir: [-0.6, 0.6, -0.3] }, mid: [0.9, 0.2, 0.1], to: { hand: [0.3, 0.55, 0.1], dir: [0.5, -0.6, 0.4] }, windup: 0.14, extendUntil: 0.36, duration: 0.58, twist: -0.7, lean: 0.12, shift: 0.05, cost: 0.024, mass: { arm: 0.6, body: 0.015 }, rotation: 1.15, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.7 },
  forehand: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.0, 0.72, -0.3], dir: [-0.4, 0.3, -0.85] }, mid: [1, 0.05, 0], to: { hand: [0.25, 0.62, 0.15], dir: [0.3, 0, 0.95] }, windup: 0.14, extendUntil: 0.36, duration: 0.56, twist: -0.85, lean: 0.06, shift: 0.04, cost: 0.024, mass: { arm: 0.6, body: 0.015 }, rotation: 1.3, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.7 },
  legSwing: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.04, 0.76, -0.24], dir: [-0.3, 0.7, -0.5] }, mid: [0.8, -0.4, 0.1], to: { hand: [0.3, 0.32, 0.1], dir: [0.4, -0.7, 0.4] }, windup: 0.14, extendUntil: 0.38, duration: 0.6, twist: -0.6, lean: 0.18, dip: 0.04, shift: 0.05, cost: 0.024, mass: { arm: 0.6, body: 0.015 }, rotation: 1, zones: ['legs'], reach: 'weapon', contactAt: 0.7 },
  poke: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.12, 0.66, -0.1], dir: [1, 0.1, 0] }, windup: 0.05, extendUntil: 0.27, duration: 0.45, twist: -0.4, lean: 0.1, shift: 0.07, depth: 0.25, step: 1.2, cost: 0.016, mass: { arm: 0.6, body: 0.02 }, rotation: 0.5, zones: ['body', 'head'], reach: 'weapon' },
  // Knife: thrusts, short and quick, from a low guard.
  stab: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.16, 0.6, -0.1], dir: [1, 0.15, 0.05] }, windup: 0.04, extendUntil: 0.25, duration: 0.42, twist: -0.6, lean: 0.12, shift: 0.07, depth: 0.25, step: 1.3, cost: 0.016, mass: { arm: 0.6, body: 0.02 }, rotation: 0.6, zones: ['body'], reach: 'weapon' },
  upStab: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.1, 0.44, -0.1], dir: [0.75, 0.65, 0] }, windup: 0.06, extendUntil: 0.27, duration: 0.45, twist: -0.4, lean: 0.1, dip: 0.03, shift: 0.06, depth: 0.25, step: 1.2, cost: 0.018, mass: { arm: 0.6, body: 0.025 }, rotation: 0.6, zones: ['body'], reach: 'weapon' },
  highStab: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.12, 0.74, -0.12], dir: [1, 0.25, 0.05] }, windup: 0.05, extendUntil: 0.27, duration: 0.45, twist: -0.65, lean: 0.12, shift: 0.07, depth: 0.25, step: 1.3, cost: 0.018, mass: { arm: 0.6, body: 0.02 }, rotation: 0.6, zones: ['head'], reach: 'weapon' },
  // The finisher's thrust (finisher.js; in no style): the dagger raised in the hand over the man lying before him, then driven down
  // into him from where the fighter kneels. No lunge, no turn of the hips: the weight comes down through the arm.
  execute: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.2, 0.43, -0.06], dir: [0.55, 0.45, 0] }, windup: 0.12, extendUntil: 0.34, duration: 0.55, twist: 0, lean: 0, shift: 0, depth: 0.2, step: 0, cost: 0.016, mass: { arm: 0.6, body: 0.02 }, rotation: 0.6, zones: ['head', 'body'], reach: 'weapon' },
  // The execution's thrust standing (finisher.js: a man broken open by a big deflect): the dagger drawn back at the shoulder and
  // driven straight at his face, through the sights of his helm; the weight forward behind it, no lunge.
  executeStanding: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.1, 0.8, -0.1], dir: [1, 0.05, 0.03] }, windup: 0.14, extendUntil: 0.36, duration: 0.6, twist: -0.3, lean: 0.08, shift: 0.05, depth: 0.2, step: 0, cost: 0.016, mass: { arm: 0.6, body: 0.04 }, rotation: 0.6, zones: ['head'], reach: 'weapon' },
  // Polearms: the head swung or driven from well back; slow to wind, long in reach.
  hammerOverhead: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'warhammer', mode: 'swing', grip: 'two', from: { hand: [0.0, 0.95, -0.1], dir: [-0.5, 0.85, -0.1] }, mid: [0.85, 0.5, 0], to: { hand: [0.3, 0.55, 0.05], dir: [0.6, -0.8, 0.05] }, windup: 0.26, extendUntil: 0.56, duration: 1.0, twist: -0.4, lean: 0.16, shift: 0.08, cost: 0.045, mass: { arm: 0.7, body: 0.06 }, rotation: 1.2, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.88 },
  hammerSide: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'warhammer', mode: 'swing', grip: 'two', from: { hand: [0.02, 0.7, -0.3], dir: [-0.3, 0.3, -0.9] }, mid: [1, 0.15, 0], to: { hand: [0.22, 0.66, 0.25], dir: [0.2, 0.05, 1] }, windup: 0.24, extendUntil: 0.54, duration: 0.95, twist: -0.9, lean: 0.08, shift: 0.06, cost: 0.045, mass: { arm: 0.7, body: 0.06 }, rotation: 1.4, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.88 },
  // A bat's swings: the hammer's two blows on the same paths, at the pace of a light club and not of a 3.4 kg hammer on a long
  // shaft. A 0.9 kg bat taken through the hammer's wind-up and swing (0.3 s out) came in at ~9 m/s and ~45 J, a third of the
  // 25-31 m/s skilled batters reach at the barrel (Welch et al. 1995, J Orthop Sports Phys Ther 22: 193; Escamilla et al. 2009,
  // J Appl Biomech 25: 210) and under a low kick; at a two-handed cut's timing (the katana's, a blade a little heavier) it
  // reaches 11-14 m/s and 75-115 J, still short of a batter's full swing (no stride, no full turn of the hips).
  batOverhead: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'bat', mode: 'swing', grip: 'two', from: { hand: [0.0, 0.95, -0.1], dir: [-0.5, 0.85, -0.1] }, mid: [0.85, 0.5, 0], to: { hand: [0.3, 0.55, 0.05], dir: [0.6, -0.8, 0.05] }, windup: 0.15, extendUntil: 0.38, duration: 0.74, twist: -0.4, lean: 0.14, shift: 0.07, cost: 0.032, mass: { arm: 0.65, body: 0.045 }, rotation: 1.2, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.86 },
  batSide: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'bat', mode: 'swing', grip: 'two', from: { hand: [0.02, 0.7, -0.3], dir: [-0.3, 0.3, -0.9] }, mid: [1, 0.15, 0], to: { hand: [0.22, 0.66, 0.25], dir: [0.2, 0.05, 1] }, windup: 0.14, extendUntil: 0.37, duration: 0.72, twist: -0.9, lean: 0.08, shift: 0.06, cost: 0.032, mass: { arm: 0.65, body: 0.045 }, rotation: 1.4, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.86 },
  // A one-handed mace: the hammer's blows from one hand, shorter and quicker.
  maceOverhead: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.0, 0.92, -0.14], dir: [-0.5, 0.85, -0.1] }, mid: [0.85, 0.45, 0], to: { hand: [0.3, 0.55, 0.05], dir: [0.6, -0.8, 0.05] }, windup: 0.16, extendUntil: 0.42, duration: 0.78, twist: -0.45, lean: 0.14, shift: 0.07, cost: 0.032, mass: { arm: 0.65, body: 0.05 }, rotation: 1.0, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.86 },
  maceSide: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.02, 0.72, -0.32], dir: [-0.3, 0.3, -0.9] }, mid: [1, 0.15, 0], to: { hand: [0.24, 0.66, 0.25], dir: [0.2, 0.05, 1] }, windup: 0.15, extendUntil: 0.4, duration: 0.74, twist: -0.85, lean: 0.07, shift: 0.05, cost: 0.032, mass: { arm: 0.65, body: 0.05 }, rotation: 1.15, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.86 },
  // The staff's butt end: the far end swings back and the butt rises
  // through him (the staff points away as it passes through the aim).
  staffButt: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.14, 0.55, -0.12], dir: [0.8, 0.5, -0.2] }, mid: [-0.9, 0.35, 0], to: { hand: [0.18, 0.75, 0.1], dir: [-0.6, -0.7, 0.2] }, windup: 0.1, extendUntil: 0.36, duration: 0.6, twist: 0.5, lean: 0.06, shift: 0.05, cost: 0.03, mass: { arm: 0.55, body: 0.04 }, rotation: 0.9, zones: ['body', 'head'], reach: 'weapon' },
  // The Shaolin staff's own play (the gun; physics/polegrip.js: the hands slide along it, `lead` m of it out ahead of the main
  // hand, and either end strikes, whichever the hands bring round the sooner). Two grips. The middle grip (`lead` 1.15: the
  // hands either side of its middle, a third of it out ahead of the front hand) for the quick blows with both ends: a short
  // chop, the rising blow from below that the turn brings up as the other end, the snapped beat at his weapon. The end grip
  // (`lead` ~1.5-1.6: the rear hand drawn to the butt, the whole staff out ahead) for the long blows, the far end whipped
  // round from overhead or from the side or along the ground at his legs: reach and a fast end, bought with the time the
  // hands take to slide there and the staff's slow turn when held from its end (turnLimit, from its inertia about the hand).
  // `fits` (ai.js moveFit): the moment each is for, as the AI sees it: `near`, inside most of its reach; `far`, at the end of
  // it; `inLine`, his weapon's point on the line between them; `open`, not; `guardHigh`, his hands held high.
  // The chop (pi gun): from the middle grip, down and across from his right, a short wind-up.
  staffChop: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'swing', grip: 'two', lead: 1.15, from: { hand: [0.02, 0.9, -0.16], dir: [-0.4, 0.75, -0.45] }, mid: [0.9, 0.2, 0.1], to: { hand: [0.28, 0.48, 0.14], dir: [0.5, -0.65, 0.5] }, windup: 0.12, extendUntil: 0.32, duration: 0.6, twist: -0.45, lean: 0.1, shift: 0.05, cost: 0.026, mass: { arm: 0.6, body: 0.03 }, rotation: 0.85, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.8, fits: { near: 1.6, far: 0.6 } },
  // The rising blow (liao gun): from below on his left up through him; after a blow down from the right the other end is the
  // one already low, and it is that end that comes up.
  staffRise: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'swing', grip: 'two', lead: 1.15, from: { hand: [0.12, 0.42, 0.16], dir: [0.4, -0.6, 0.6] }, mid: [0.9, 0.1, 0], to: { hand: [0.14, 0.86, -0.12], dir: [0.35, 0.8, -0.45] }, windup: 0.1, extendUntil: 0.3, duration: 0.56, twist: 0.35, lean: 0.04, shift: 0.04, cost: 0.024, mass: { arm: 0.55, body: 0.025 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.8, fits: { near: 1.6, far: 0.5, guardHigh: 1.5 } },
  // The beat (lan / bo): a short snap across at his weapon's middle to knock it off the line (zones 'blade'), made when his
  // point is in line; the thrust or the chop goes in behind it (the style's combos). The hands a little back from the middle
  // grip (`lead` 1.35), the far end out to meet a long weapon's middle from where its point keeps him.
  staffBeat: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'swing', grip: 'two', lead: 1.35, from: { hand: [0.08, 0.74, 0.1], dir: [0.3, 0.7, 0.6] }, mid: [0.7, -0.2, -0.7], to: { hand: [0.24, 0.58, -0.12], dir: [0.55, -0.45, -0.65] }, windup: 0.06, extendUntil: 0.22, duration: 0.4, twist: 0.25, lean: 0.06, shift: 0.04, cost: 0.02, mass: { arm: 0.6, body: 0.03 }, rotation: 0.6, zones: ['blade'], reach: 'weapon', contactAt: 0.7, fits: { inLine: 3, open: 0.05 } },
  // The thrust with the sliding grip (chuo gun): the rear hand drawn back to the butt and driving the staff out through the
  // front hand, which only guides it (physics.js updateWeapon: the front hand holds the line wherever along the staff it is),
  // the body stepping in behind it. Its reach is the staff's whole length out ahead.
  staffThrust: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'thrust', grip: 'two', lead: 1.45, from: { hand: [-0.16, 0.58, -0.1], dir: [1, 0.08, 0] }, windup: 0.14, extendUntil: 0.38, duration: 0.64, twist: -0.4, lean: 0.18, shift: 0.14, depth: 0.3, step: 1.8, cost: 0.026, extendShare: 0.6, mass: { arm: 0.8, body: 0.18 }, rotation: 0.5, zones: ['body', 'head'], reach: 'weapon', fits: { far: 1.6, near: 0.5, inLine: 0.4 } },
  // The long smash (the reference clip's blow): the rear hand slid to the butt, the staff raised over the head and whipped down
  // with the far end; the most reach and the fastest end of any, and the longest to make.
  staffSmash: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'swing', grip: 'two', lead: 1.6, from: { hand: [-0.02, 0.98, -0.12], dir: [-0.55, 0.8, -0.1] }, mid: [0.85, 0.4, 0], to: { hand: [0.3, 0.52, 0.05], dir: [0.6, -0.8, 0.05] }, windup: 0.26, extendUntil: 0.54, duration: 0.95, twist: -0.45, lean: 0.18, shift: 0.09, step: 0.6, cost: 0.044, mass: { arm: 0.7, body: 0.06 }, rotation: 1.2, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.88, fits: { far: 1.5, near: 0.25 } },
  // The long wheel (heng sao): the same end grip swung round flat from his right at the head or the ribs, carrying on through.
  staffWheel: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'swing', grip: 'two', lead: 1.55, sweep: true, from: { hand: [0.02, 0.72, -0.3], dir: [-0.3, 0.25, -0.92] }, mid: [1, 0.12, 0], to: { hand: [0.22, 0.66, 0.26], dir: [0.2, 0.05, 1] }, windup: 0.24, extendUntil: 0.52, duration: 0.92, twist: -0.9, lean: 0.08, shift: 0.06, step: 0.5, cost: 0.044, mass: { arm: 0.7, body: 0.06 }, rotation: 1.4, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.88, fits: { far: 1.5, near: 0.3 } },
  // The low sweep (sao tang gun): from the end grip, the far end along the ground at his shins; a blow that lands takes his feet
  // from under him (`hook` 'reap': physics.js hookLeg) or at least the leg; made most when his guard is up.
  staffSweep: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'staff', mode: 'swing', grip: 'two', lead: 1.5, sweep: true, from: { hand: [0.0, 0.62, -0.3], dir: [-0.2, -0.15, -1] }, mid: [1, -0.4, 0], to: { hand: [0.16, 0.5, 0.25], dir: [0.3, -0.3, 1] }, windup: 0.22, extendUntil: 0.5, duration: 0.9, twist: -0.8, lean: 0.2, dip: 0.12, shift: 0.07, step: 0.5, cost: 0.04, mass: { arm: 0.75, body: 0.08 }, rotation: 1, zones: ['shins'], reach: 'weapon', contactAt: 0.85, hook: 'reap', fits: { guardHigh: 2.5, far: 1.3, near: 0.4 } },
  // The war hammer's top spike driven in a full stroke, as a spear's point is (spearThrust): the hands drawn back to the
  // hip, the spike driven half a metre past the mark and out early (`extendShare`), more of the body behind it. Braking at
  // the skin (depth 0.25, from the guard), it met him at a walk: in bouts a median ~3 m/s and ~15 J, a shove; now ~5 m/s, ~30 J.
  hammerThrust: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'warhammer', mode: 'thrust', grip: 'two', from: { hand: [-0.18, 0.6, -0.08], dir: [1, 0.2, 0] }, windup: 0.18, extendUntil: 0.5, duration: 0.85, twist: -0.3, lean: 0.18, shift: 0.12, depth: 0.5, step: 1.2, cost: 0.035, extendShare: 0.6, mass: { arm: 0.75, body: 0.12 }, rotation: 0.8, zones: ['head', 'body'], reach: 'weapon' },
  naginataSweep: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'naginata', mode: 'swing', grip: 'two', sweep: true, from: { hand: [0.0, 0.72, -0.3], dir: [-0.3, 0.2, -0.95] }, mid: [1, 0.05, 0], to: { hand: [0.2, 0.66, 0.26], dir: [0.2, 0, 1] }, windup: 0.2, extendUntil: 0.46, duration: 0.85, twist: -0.85, lean: 0.06, shift: 0.05, cost: 0.04, mass: { arm: 0.6, body: 0.04 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.8 },
  naginataCut: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'naginata', mode: 'swing', grip: 'two', from: { hand: [0.0, 0.92, -0.14], dir: [-0.45, 0.7, -0.5] }, mid: [0.9, 0.2, 0.1], to: { hand: [0.26, 0.45, 0.15], dir: [0.5, -0.65, 0.5] }, windup: 0.2, extendUntil: 0.44, duration: 0.82, twist: -0.5, lean: 0.12, shift: 0.06, cost: 0.038, mass: { arm: 0.6, body: 0.035 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.8 },
  naginataRising: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'naginata', mode: 'swing', grip: 'two', from: { hand: [0.12, 0.42, -0.2], dir: [0.5, -0.6, -0.55] }, mid: [0.9, 0.1, 0], to: { hand: [0.12, 0.85, 0.12], dir: [0.35, 0.8, 0.45] }, windup: 0.16, extendUntil: 0.42, duration: 0.78, twist: 0.3, lean: 0.05, shift: 0.04, cost: 0.034, mass: { arm: 0.55, body: 0.03 }, rotation: 0.8, zones: ['body'], reach: 'weapon', contactAt: 0.8 },
  naginataThrust: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'naginata', mode: 'thrust', grip: 'two', from: { hand: [0.05, 0.6, -0.06], dir: [1, 0.12, 0] }, windup: 0.1, extendUntil: 0.36, duration: 0.65, twist: -0.3, lean: 0.16, shift: 0.1, depth: 0.25, step: 1.5, cost: 0.03, mass: { arm: 0.6, body: 0.05 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  // The spear's thrust: both arms and a step drive the point, the body's weight behind it.
  // Spear thrusts in full strokes: the shaft drawn right back to the hip, then driven out to the arms' length with the body behind it.
  spearThrust: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [-0.22, 0.58, -0.1], dir: [1, 0.08, 0] }, windup: 0.14, extendUntil: 0.36, duration: 0.62, twist: -0.45, lean: 0.2, shift: 0.16, depth: 0.65, step: 2.1, cost: 0.026, extendShare: 0.6, mass: { arm: 0.8, body: 0.2 }, rotation: 0.5, zones: ['body', 'head'], reach: 'weapon' },
  spearJab: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [-0.14, 0.6, -0.09], dir: [1, 0.1, 0] }, windup: 0.09, extendUntil: 0.27, duration: 0.46, twist: -0.32, lean: 0.14, shift: 0.12, depth: 0.5, step: 1.6, cost: 0.018, extendShare: 0.6, mass: { arm: 0.7, body: 0.12 }, rotation: 0.5, zones: ['body', 'head'], reach: 'weapon' },
  spearSweep: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', from: { hand: [0.0, 0.7, -0.25], dir: [-0.1, 0.25, -1] }, mid: [1, 0, 0], to: { hand: [0.18, 0.62, 0.2], dir: [0.3, -0.1, 1] }, windup: 0.16, extendUntil: 0.42, duration: 0.75, twist: -0.7, lean: 0.06, shift: 0.04, cost: 0.03, mass: { arm: 0.55, body: 0.03 }, rotation: 1, zones: ['legs', 'body'], reach: 'weapon', contactAt: 0.85 },
  // The lance on foot, held low as if couched: the point driven at the body
  // with a step and the trunk behind it (`mass.body`), at the face from a
  // higher hold, or a short jab to keep a man off. Slow to start and to bring
  // back: a heavy shaft (WORLD.weapons.heavyFrom slows it further).
  // The couched charge: the lance tucked under the arm at the hip, the point
  // on the line to his middle (`couched`: the line set as it begins and held,
  // the heading held too), carried in at a run for up to `carry` s; when the
  // point is within `driveFrom` m of his middle the body throws itself in
  // behind it, the hand going `drive` m on along that line with the lunge,
  // braced behind it through his planted feet and shoulder (`mass.body`: on foot, a
  // quarter of him — no saddle and lance rest to put his whole weight on the point).
  // Carried at the hip at a run it bobs with his stride: `wander` of a heavy weapon's wander held out;
  // the shaft along his side, the hands angle it at most `swing` rad (~17 degrees) across him.
  lanceCharge: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [0.14, 0.58, -0.12], dir: [1, 0, 0] }, windup: 0.15, extendUntil: 0.4, duration: 0.8, twist: 0, lean: 0.18, shift: 0.14, step: 2.6, cost: 0.05, extendShare: 0.7, mass: { arm: 0.6, body: 0.25 }, rotation: 0, zones: ['body'], reach: 'weapon', holdHeading: true, couched: { carry: 1.6, drive: 0.4, lead: 0.5, wander: 0.5, swing: 0.3 } },
  lanceThrust: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [-0.2, 0.56, -0.12], dir: [1, 0.04, 0] }, windup: 0.2, extendUntil: 0.46, duration: 0.86, twist: -0.35, lean: 0.14, shift: 0.1, depth: 0.6, step: 1.4, cost: 0.03, extendShare: 0.6, mass: { arm: 0.85, body: 0.3 }, rotation: 0.4, zones: ['body'], reach: 'weapon' },
  lanceHigh: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [-0.16, 0.66, -0.12], dir: [1, 0.14, 0] }, windup: 0.2, extendUntil: 0.46, duration: 0.86, twist: -0.35, lean: 0.12, shift: 0.09, depth: 0.55, step: 1.3, cost: 0.03, extendShare: 0.6, mass: { arm: 0.85, body: 0.26 }, rotation: 0.4, zones: ['head', 'body'], reach: 'weapon' },
  lanceJab: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', from: { hand: [-0.12, 0.58, -0.1], dir: [1, 0.06, 0] }, windup: 0.14, extendUntil: 0.34, duration: 0.62, twist: -0.25, lean: 0.1, shift: 0.08, depth: 0.45, step: 1.1, cost: 0.02, extendShare: 0.6, mass: { arm: 0.75, body: 0.16 }, rotation: 0.4, zones: ['body', 'head'], reach: 'weapon' },
  // Hoplomachus: the spear thrust overhand at the face and throat, or
  // underhand at the belly; then, with the spear gone, the gladius.
  spearHigh: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [-0.02, 0.86, -0.18], dir: [1, -0.05, 0.05] }, windup: 0.1, extendUntil: 0.36, duration: 0.6, twist: -0.6, lean: 0.14, shift: 0.1, depth: 0.25, step: 1.6, cost: 0.026, mass: { arm: 0.6, body: 0.04 }, rotation: 0.5, zones: ['head', 'body'], reach: 'weapon' },
  spearLow: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [-0.04, 0.5, -0.18], dir: [1, 0.12, 0.05] }, windup: 0.08, extendUntil: 0.34, duration: 0.56, twist: -0.5, lean: 0.12, shift: 0.1, depth: 0.25, step: 1.6, cost: 0.024, mass: { arm: 0.6, body: 0.04 }, rotation: 0.5, zones: ['body'], reach: 'weapon' },
  // The sica round the shield: from wide on the sword side, hooking in at the flank and the back of the leg.
  sicaHook: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.02, 0.62, -0.34], dir: [-0.3, 0.2, -0.9] }, mid: [1, -0.05, 0.1], to: { hand: [0.28, 0.5, 0.18], dir: [0.4, -0.15, 0.9] }, windup: 0.12, extendUntil: 0.34, duration: 0.52, twist: -0.8, lean: 0.1, shift: 0.05, cost: 0.022, mass: { arm: 0.6, body: 0.015 }, rotation: 1.2, zones: ['body', 'legs'], reach: 'weapon', contactAt: 0.7 },
  // A low thrust past the shield's lower edge.
  sicaThrust: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.08, 0.5, -0.16], dir: [1, -0.05, 0.1] }, windup: 0.06, extendUntil: 0.3, duration: 0.5, twist: -0.6, lean: 0.16, shift: 0.08, depth: 0.22, step: 1.4, cost: 0.02, mass: { arm: 0.6, body: 0.03 }, rotation: 0.6, zones: ['body', 'legs'], reach: 'weapon' },
  // The shield bash: the shield driven out from the shoulder with a step, its
  // face (and its weight) into the man: a shove more than a blow (the broad
  // face spreads it), to knock him back or off his feet.
  shieldBash: { kind: 'strike', limb: 'lHand', path: 'straight', bash: true, windup: 0.1, extendUntil: 0.3, duration: 0.6, twist: 0.35, lean: 0.14, shift: 0.1, step: 1.3, cost: 0.03, contactSeconds: 0.02, mass: { arm: 0.8, body: 0.3 }, push: true, rotation: 0.4, zones: ['body', 'head'], reach: 'arm' },
  // The scissor's crescent: a short slash with the steel-cased left arm.
  crescentSlash: { kind: 'strike', limb: 'lHand', path: 'hook', windup: 0.1, extendUntil: 0.3, duration: 0.5, twist: 0.45, shift: 0.03, cost: 0.026, mass: { arm: 0.7, body: 0.02 }, rotation: 1.3, cuts: true, zones: ['head', 'body'], reach: 'close' },
  gladiusThrust: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.08, 0.6, -0.14], dir: [1, 0.1, 0.05] }, windup: 0.06, extendUntil: 0.3, duration: 0.5, twist: -0.6, lean: 0.12, shift: 0.08, depth: 0.25, step: 1.5, cost: 0.02, mass: { arm: 0.6, body: 0.03 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  gladiusCut: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.0, 0.88, -0.2], dir: [-0.55, 0.65, -0.4] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.28, 0.5, 0.12], dir: [0.5, -0.6, 0.45] }, windup: 0.1, extendUntil: 0.3, duration: 0.6, twist: -0.6, lean: 0.12, shift: 0.05, cost: 0.024, mass: { arm: 0.6, body: 0.02 }, rotation: 0.7, zones: ['body', 'head'], reach: 'weapon' },
  // The duellist's sword in one hand (rapier, jian): the lunge, the body
  // turned fully side-on behind the arm and the rear leg driving, the free
  // arm flung back as a counterweight (`counterArm`, local in heights) so he
  // can lean out past his feet and still recover; it carries the point
  // `lunge` of his height further than a thrust from the guard.
  swordLunge: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.2, 0.68, -0.12], dir: [1, 0.05, 0.02] }, windup: 0.05, extendUntil: 0.3, duration: 0.56, twist: -0.95, lean: 0.3, shift: 0.22, depth: 0.3, step: 2.4, cost: 0.024, extendShare: 0.6, mass: { arm: 0.5, body: 0.08 }, rotation: 0.4, zones: ['body', 'head'], reach: 'weapon', lunge: 0.14, counterArm: [-0.3, 0.74, 0.14] },
  // A quick thrust from the guard: the arm alone, the point in and out.
  quickThrust: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', from: { hand: [0.14, 0.66, -0.12], dir: [1, 0.06, 0.03] }, windup: 0.04, extendUntil: 0.22, duration: 0.38, twist: -0.45, lean: 0.1, shift: 0.06, depth: 0.22, step: 1.2, cost: 0.015, extendShare: 0.65, mass: { arm: 0.5, body: 0.03 }, rotation: 0.4, zones: ['body', 'head'], reach: 'weapon' },
  // The jian's flicking cut: from the wrist and elbow, a short arc with the
  // last third of the blade, back on guard before he can answer.
  flickCut: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', from: { hand: [0.1, 0.8, -0.16], dir: [-0.2, 0.8, -0.35] }, mid: [0.95, 0.1, 0.1], to: { hand: [0.3, 0.6, 0.06], dir: [0.6, -0.55, 0.35] }, windup: 0.05, extendUntil: 0.22, duration: 0.4, twist: -0.4, lean: 0.1, shift: 0.04, cost: 0.016, mass: { arm: 0.5, body: 0.015 }, rotation: 0.9, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.8 },
  // Weapon arts (weaponarts.js: the player's, with his blood up; a weapon's `art` names its own). In no style: nothing
  // multiplies them; each is stronger only for how it is made — a longer wind-up and a longer path for the hands, the hips
  // turned away first and then through (`coil`: the share of `twist` wound the other way in the wind-up), the whole body
  // turned off his man and back into the blow (`turn`, rad: the turn's speed carries the arms round with it), a step back
  // first (`retreat`), a step or a lunge carrying the body in behind it (`step`), more of the body's mass behind the blow
  // (`mass.body`), the pommel instead of the blade (`hilt`) (physics/arts.js). They cost an all-out effort (`cost`, five or
  // six times a plain blow's), and a committed blow leaves him open after it (a long `duration`). `art` marks them (in no
  // style: no AI picks them).
  // How an art is measured and timed (the swung ones): made at the distance its head lands at (`range`: through the wind-up
  // his feet take him in or back to it, his eye on his man, physics/arts.js), the head's sweet spot laid on the mark
  // (`sweetSpot`: the middle of the striking part, a hammer's head, a club's thick half, weapons.js contactShare), the mark met
  // late in the stroke (`meet` of the drive, not half way: the weapon, lagging the hands, is then at its full speed), at his
  // waist below his guard for a flat arc (`bodyAt`: the share of the way from his hips to his neck it aims at), the legs
  // launching the lunge a moment before the arms strike (`stepLead`, s: the legs first in the chain). With the whole body
  // turning through it (`turn`) the arms are locked and everything turns about his spine (physics/arts.js turningMass). The
  // mass behind a swung art (`mass.body`) is a quarter of him at most: his weight stepping in and turning behind the blow,
  // coupled through locked arms (a thrust's lunge puts a third behind its point). The tuning of each was measured (test/
  // weaponarts.test.js: its best blow against its weapon's best plain one, by its family's harm, 1.6 to 2 times; the guandao's
  // and the flanged mace's a little less, 1.5 and 1.6), and the head speeds kept a man's: no faster than his plain blows'
  // by much (polearm and hammer heads ~32-33 m/s at the most, a sword's point 23-27, an ōdachi's 31, a one-handed mace's 23-26).
  // Iai (nukitsuke): the katana or ōdachi brought back to the left hip as if in its scabbard, point trailing behind, the hips
  // and the whole body turned away to the left after it (`turn` < 0: a swing from his left); then drawn out in one horizontal
  // cut across him from left to right with a stamping step, the body turning back through with it: the hand travels from
  // behind the hip to beyond his far side, the blade turns nearly 200 degrees. Measured to his distance, the last fifth of
  // the blade on him (`range`, `contactAt`), met late in the stroke. (Its point at ~23 m/s, the ōdachi's ~31, as their plain
  // cuts' ~24 and ~30: once drawn faster than any man's, ~31 and ~39; now the gain is the body turning behind it.)
  artIai: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, sweep: true, turn: -1.43, from: { hand: [-0.04, 0.5, 0.14], dir: [-0.85, -0.2, 0.45] }, mid: [1, 0.06, 0], to: { hand: [0.2, 0.64, -0.32], dir: [0.1, 0.08, -1] }, windup: 0.3, extendUntil: 0.6, duration: 1.1, twist: 0.97, coil: 0.53, lean: 0.12, shift: 0.12, step: 2.36, range: 1.14, meet: 0.64, bodyAt: 0.46, cost: 0.16, mass: { arm: 0.78, body: 0.21 }, rotation: 0.9, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.79 },
  // The pommel strike (Knaufschlag): the long sword's hilt drawn back by the right shoulder, the blade laid back over it, then
  // driven pommel first into his face (his chest if the face is not to be had) (`hilt`: the pommel strikes, all blunt) with both hands, a deep step in and the
  // trunk thrown in behind it, as a spear's point is: a steel knob with both arms and the body behind it, a mace's blow.
  artPommel: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', art: true, hilt: true, from: { hand: [-0.1, 0.76, -0.14], dir: [-0.6, 0.75, -0.2] }, windup: 0.2, extendUntil: 0.42, duration: 0.8, twist: -0.8, coil: 0.5, lean: 0.28, shift: 0.18, depth: 0.12, step: 2.6, cost: 0.14, extendShare: 0.6, mass: { arm: 0.85, body: 0.2 }, rotation: 1.2, zones: ['head', 'body'], reach: 'close' },
  // The jian's art: a drawing cut. The sword hand rises high over the right shoulder, the blade laid back behind it, the hips
  // wound (`coil`) and the shoulders turned off him (`turn`); then with a lunging step the whole body turns back through as the
  // edge, laid true along the line of the cut (no turn off the edge: `trueEdge`), is drawn through him back towards the hip,
  // the arm pulling as it falls, so the whole length of the edge passes through the flesh: the deepest wound a light sword
  // makes. Measured to put the last third of the edge on him (`range`, `contactAt`), met late in the stroke at full speed.
  // (Wuxia/dao: about twice the plain forehand's cut; the point at 23-27 m/s, as a plain jian cut's ~27.)
  artDrawCut: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', art: true, trueEdge: true, turn: 0.77, from: { hand: [0.02, 0.98, -0.24], dir: [-0.7, 0.5, -0.5] }, mid: [0.95, 0.1, 0.12], to: { hand: [0.1, 0.46, 0.2], dir: [-0.1, -0.55, 0.85] }, windup: 0.27, extendUntil: 0.53, duration: 0.85, twist: -0.62, coil: 0.67, lean: 0.1, shift: 0.15, step: 1.9, range: 1.19, meet: 0.66, cost: 0.12, mass: { arm: 0.87, body: 0.2 }, rotation: 0.8, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.82 },
  // The polearm's wheel: the head swung right round behind him and high, the body turned away after it (`turn`, ~80 degrees)
  // and the hips wound (`coil`), almost his back to his man; then the whole body turns back through with a long step as the
  // blade comes round in a wide flat arc at his waist, under his arms (`bodyAt`): the blade's turn and the body's together,
  // both arms locked to the shaft and the trunk behind them (everything turning about his spine). The blade meets him with
  // its lower half (`contactAt`) late in the stroke (`meet`), its head then at ~32-33 m/s, a plain cut's ~32: the gain is the
  // mass turning behind it. (The naginata's wound ~1.7 times its plain cut's, the guandao's ~1.5: its plain cut is already
  // as fast as a polearm goes.)
  artWheel: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, sweep: true, turn: 1.45, from: { hand: [0, 0.92, -0.14], dir: [-0.7, 0.5, -0.5] }, mid: [1, 0, 0], to: { hand: [0.22, 0.55, 0.3], dir: [-0.35, 0, 1] }, windup: 0.51, extendUntil: 0.89, duration: 1.4, twist: -0.8, coil: 0.71, lean: 0.24, dip: 0.06, shift: 0.08, step: 2.31, stepLead: 0.05, range: 1.13, meet: 0.6, bodyAt: 0.28, cost: 0.18, mass: { arm: 0.91, body: 0.25 }, rotation: 1.4, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.68 },
  // The war hammer's charged blow: the head swung right back behind the right shoulder, the body turned away after it (`turn`)
  // and the hips wound (`coil`), held there a moment; then with a long driving step the whole body turns back into the blow
  // as it comes down and across him, the body dropping into it (`dip`, `lean`): the turning trunk carries the hands round,
  // its speed added to the arms', and the hammer's head (`sweetSpot`) meets him, not its haft, at ~27 m/s (its top ~33; a
  // plain blow's ~20 and ~26), a quarter of him behind it.
  artCrush: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, turn: 0.79, from: { hand: [-0.1, 0.8, -0.3], dir: [-0.9, 0.3, -0.3] }, mid: [1, 0.2, -0.15], to: { hand: [0.22, 0.6, 0.25], dir: [-0.2, -0.4, 1] }, windup: 0.52, extendUntil: 0.79, duration: 1.35, twist: -0.96, coil: 0.49, lean: 0.22, dip: 0.08, shift: 0.1, step: 2.8, stepLead: 0.03, range: 0.89, meet: 0.53, bodyAt: 0.46, sweetSpot: true, cost: 0.2, mass: { arm: 0.8, body: 0.25 }, rotation: 1.5, zones: ['head', 'body'], reach: 'weapon' },
  // The kanabo's: a five-kilo club is not whipped round like a hammer: it is laid back flat behind his right side, the body
  // turned after it, and carried into him by the body — a long drive (a slower stroke than the hammer's), the longest step,
  // the body dropping into it (`dip`) — so that its thick half (`sweetSpot`), not its end, lands with a quarter of him behind
  // it: the club's head at ~28 m/s, the thick of it at ~14 (a plain blow's ~12), a mass more than speed.
  artCrushClub: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, turn: 0.7, from: { hand: [-0.1, 0.8, -0.3], dir: [-0.6, 0.2, -0.75] }, mid: [1, 0.2, -0.15], to: { hand: [0.22, 0.55, 0.3], dir: [-0.2, -0.4, 1] }, windup: 0.6, extendUntil: 0.9, duration: 1.5, twist: -0.46, coil: 0.31, lean: 0.17, dip: 0.19, shift: 0.1, step: 2.92, stepLead: 0.07, range: 1.01, meet: 0.51, bodyAt: 0.37, sweetSpot: true, cost: 0.2, mass: { arm: 0.8, body: 0.25 }, rotation: 1.5, zones: ['head', 'body'], reach: 'weapon' },
  // The same with a one-handed mace: no turn of the body away (the shield arm stays before him), but the mace swung back low
  // and far behind him and the hips wound hard (`coil`); the legs launch the lunge a moment before the arm strikes
  // (`stepLead`), so his weight is moving in as the blow lands, low at his side under the guard (`bodyAt`), the shoulder
  // dropping in behind it: its head at ~24 m/s, a plain blow's ~18.
  artCrushOne: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', art: true, from: { hand: [-0.15, 0.85, -0.35], dir: [-0.9, 0.1, -0.4] }, mid: [1, 0.1, -0.2], to: { hand: [0.2, 0.5, 0.35], dir: [-0.2, -0.3, 1] }, windup: 0.48, extendUntil: 0.71, duration: 1.1, twist: -0.69, coil: 0.8, lean: 0.11, dip: 0.14, shift: 0.1, step: 1.8, stepLead: 0.19, range: 1.11, meet: 0.62, bodyAt: 0.27, sweetSpot: true, cost: 0.15, mass: { arm: 0.84, body: 0.25 }, rotation: 1.3, zones: ['head', 'body'], reach: 'weapon' },
  // The spear's art: a step back out of his reach (`retreat`, the legs driving him back through the wind-up) with the shaft drawn
  // right back to the rear hip; then the whole body thrown forward in a long lunge behind the point, a third of his weight
  // behind it: it needs the room it made, and from there it goes in deeper than a thrust from where he stood.
  artSpear: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', art: true, retreat: 0.6, from: { hand: [-0.34, 0.56, -0.12], dir: [1, 0.06, 0] }, windup: 0.32, extendUntil: 0.72, duration: 1.1, twist: -0.6, lean: 0.3, shift: 0.24, depth: 0.8, step: 3.2, cost: 0.18, extendShare: 0.55, mass: { arm: 0.85, body: 0.32 }, rotation: 0.5, zones: ['body', 'head'], reach: 'weapon' },
  // ---- The situational arts (weaponarts.js ARTS.choices: the art made is the one the moment asks for; each family's own above
  // is its default). Made of the same mechanics as the rest, nothing multiplied: a different path, a different part of the
  // weapon, a different place on him.
  // The long sword's mordhau (the murder-stroke): the sword gripped reversed, the hilt raised back over the right shoulder, then
  // swung straight down onto his helm hilt first (`hilt: 'cross'`: the hilt end strikes, all blunt, the quillon's narrow end
  // driving through plate as a hammer's face does: physics/arts.js ART_MECHANICS.cross) with a step and the body dropping in
  // behind it, measured to his distance (`range`): what an edge cannot do to plate. (The hands stay on the grip in this model:
  // the hilt's lever is the grip's, not half the blade's.)
  artMordhau: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, hilt: 'cross', from: { hand: [-0.1, 1.05, 0.18], dir: [0.6, -0.8, 0] }, mid: [-0.6, 0.5, 0], to: { hand: [0.4, 0.8, 0.18], dir: [-0.3, 0.95, 0] }, windup: 0.3, extendUntil: 0.5, duration: 0.95, twist: -1, coil: 0.5, lean: 0.2, dip: 0.1, shift: 0.12, step: 2.4, stepLead: 0.04, range: 0.6, meet: 0.6, cost: 0.15, mass: { arm: 0.85, body: 0.25 }, rotation: 1.2, zones: ['head', 'body'], reach: 'close' },
  // The half-sword thrust as an art (the player's, weaponarts.js): the plain thrust (`halfSword`, above), made with his blood up
  // from wherever his sword is: the wind-up long enough (`windup`) for the hilt to go up over his head and the left hand to
  // let go of the grip and take the blade at its middle (physics.js updateWeapon: the arm's own pace) before the point goes in.
  artHalfSword: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', art: true, half: true, placed: 0.8, from: { hand: [0.02, 1.04, -0.08], dir: [0.72, -0.69, 0.02] }, windup: 0.34, extendUntil: 0.62, duration: 1.0, twist: 0.35, coil: 0.2, lean: 0.14, dip: 0.04, shift: 0.1, depth: 0.18, step: 0.9, extendShare: 0.6, cost: 0.12, mass: { arm: 0.9, body: 0.28 }, rotation: 0.4, zones: ['throat', 'sights', 'armpit'], reach: 'close' },
  // Kesagiri as an art: the sword raised high over the right shoulder, the hips wound and the body turned off him, then the
  // diagonal cut from his left shoulder down through to his right hip with a deep step, the whole body turning back behind it.
  artKesagiri: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, turn: 0.7, from: { hand: [0.02, 1.0, -0.2], dir: [-0.5, 0.6, -0.6] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.27, 0.42, 0.22], dir: [0.45, -0.7, 0.55] }, windup: 0.28, extendUntil: 0.56, duration: 1.0, twist: -0.7, coil: 0.55, lean: 0.16, dip: 0.08, shift: 0.12, step: 2.2, stepLead: 0.04, range: 1.1, meet: 0.62, bodyAt: 0.75, cost: 0.15, mass: { arm: 0.8, body: 0.21 }, rotation: 0.9, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.8 },
  // Tsuki at the throat: both hands drive the point up under his chin with a long lunge, the body thrown in behind it — between
  // the helmet's rim and the breastplate's, where an armoured man is open.
  artTsuki: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', art: true, from: { hand: [-0.12, 0.62, -0.04], dir: [1, 0.25, 0] }, windup: 0.24, extendUntil: 0.56, duration: 0.95, twist: -0.5, coil: 0.4, lean: 0.3, shift: 0.24, depth: 0.3, step: 3, extendShare: 0.6, cost: 0.14, mass: { arm: 0.85, body: 0.28 }, rotation: 0.4, zones: ['throat'], reach: 'weapon' },
  // The wrist cut: a rising cut from low on the left, outside his sword arm, the edge true and the blade near upright so that its
  // inner third (`contactAt`) comes up under his sword hand and forearm, measured to his distance (`range`): the hand or its
  // grip is what it takes (an arm's blow strains his grip, physics.js strainGrip; a cut deep enough severs).
  artWristCut: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', art: true, trueEdge: true, turn: -0.3, from: { hand: [0.1, 0.5, 0.4], dir: [0.2, -0.6, 0.75] }, mid: [0.3, 0.9, 0], to: { hand: [0.15, 0.95, -0.05], dir: [-0.2, 0.9, -0.4] }, windup: 0.2, extendUntil: 0.44, duration: 0.8, twist: 0.5, coil: 0.5, lean: 0.12, shift: 0.12, step: 1.8, range: 0.6, meet: 0.6, cost: 0.1, mass: { arm: 0.8, body: 0.12 }, rotation: 0.8, zones: ['hand'], reach: 'weapon', contactAt: 0.35 },
  // The backhand whirl: the sword arm drawn across to the left shoulder and the body turned away after it, then whirled back
  // round in a flat backhand cut at his neck (from his right to his left as he sees it), the edge true, a step carrying it.
  artBackhand: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', art: true, trueEdge: true, sweep: true, turn: -1.2, from: { hand: [0.0, 0.78, 0.22], dir: [-0.7, 0.3, 0.6] }, mid: [1, 0.05, 0], to: { hand: [0.18, 0.72, -0.3], dir: [0.1, 0, -1] }, windup: 0.3, extendUntil: 0.58, duration: 1.0, twist: 0.8, coil: 0.5, lean: 0.1, shift: 0.12, step: 2, range: 1.15, meet: 0.62, cost: 0.13, mass: { arm: 0.8, body: 0.2 }, rotation: 0.8, zones: ['throat', 'head'], reach: 'weapon', contactAt: 0.78 },
  // The spear's leg sweep: the shaft swung low round at his shins, the body dropping into it, and carried on through them
  // (`hook: 'reap'`: what has caught is driven on along the sweep by the arms), measured to put the shaft's head end on his shins
  // (`range`): his feet taken from under him.
  artLegSweep: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, turn: 0.9, from: { hand: [0.0, 0.6, -0.3], dir: [-0.2, -0.2, -1] }, mid: [1, -0.35, 0], to: { hand: [0.15, 0.5, 0.25], dir: [0.3, -0.3, 1] }, windup: 0.3, extendUntil: 0.62, duration: 1.1, twist: -0.8, coil: 0.6, lean: 0.2, dip: 0.15, shift: 0.08, step: 1.6, cost: 0.15, mass: { arm: 0.85, body: 0.2 }, range: 1.1, meet: 0.6, rotation: 1, zones: ['shins'], reach: 'weapon', contactAt: 0.7, hook: 'reap' },
  // The butt strike: a man inside the point is met with the other end, the shaft reversed and driven butt first into his chest
  // or his face (`hilt`: the end behind the hands), a short step and the trunk behind it.
  artButt: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'two', art: true, hilt: true, from: { hand: [0.05, 0.66, -0.1], dir: [-0.7, 0.6, -0.2] }, windup: 0.16, extendUntil: 0.4, duration: 0.75, twist: -0.6, coil: 0.4, lean: 0.25, shift: 0.18, depth: 0.1, step: 1.2, extendShare: 0.6, cost: 0.12, mass: { arm: 0.85, body: 0.25 }, rotation: 0.8, zones: ['body', 'head'], reach: 'close' },
  // The polearm's cleaving chop: the head raised high behind him, then brought straight down over the top onto a man below or
  // near, the body dropping into it (`dip`) with a long step, measured to put the blade's lower half on him.
  artCleave: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, from: { hand: [0.0, 1.0, -0.08], dir: [-0.6, 0.75, -0.1] }, mid: [0.85, 0.3, 0], to: { hand: [0.3, 0.4, 0.05], dir: [0.6, -0.8, 0.05] }, windup: 0.4, extendUntil: 0.72, duration: 1.25, twist: -0.5, coil: 0.5, lean: 0.25, dip: 0.15, shift: 0.1, step: 2.4, stepLead: 0.05, range: 1.1, meet: 0.6, cost: 0.16, mass: { arm: 0.9, body: 0.25 }, rotation: 1.2, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.75 },
  // The war hammer's beak: the charged blow (artCrush's) with the head turned in the hands, the spike behind the face leading
  // (`beak`: weapons.js warhammer `beak`), into plate where it meets it square: the bec de corbin's work.
  artBeak: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'two', art: true, beak: true, turn: 0.79, from: { hand: [-0.1, 0.8, -0.3], dir: [-0.9, 0.3, -0.3] }, mid: [1, 0.2, -0.15], to: { hand: [0.22, 0.6, 0.25], dir: [-0.2, -0.4, 1] }, windup: 0.52, extendUntil: 0.79, duration: 1.35, twist: -0.96, coil: 0.49, lean: 0.22, dip: 0.08, shift: 0.1, step: 2.8, stepLead: 0.03, range: 0.89, meet: 0.53, bodyAt: 0.46, sweetSpot: true, cost: 0.2, mass: { arm: 0.8, body: 0.25 }, rotation: 1.5, zones: ['head', 'body'], reach: 'weapon' },
  // The hook and pull: the head swung low behind his leg (or over his shield's rim) and, caught, drawn back hard to the hips
  // with both arms (`hook: 'pull'`): his foot taken out from under him, or his shield dragged aside.
  artHook: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', art: true, from: { hand: [0.05, 0.7, -0.3], dir: [-0.3, -0.2, -0.9] }, mid: [0.9, -0.4, 0.1], to: { hand: [-0.05, 0.5, 0.15], dir: [0.2, -0.5, 0.85] }, windup: 0.26, extendUntil: 0.6, duration: 1.0, twist: -0.6, coil: 0.4, lean: 0.15, dip: 0.12, shift: 0.06, step: 1.4, cost: 0.12, mass: { arm: 0.85, body: 0.2 }, rotation: 1, zones: ['shins', 'shield'], reach: 'weapon', sweetSpot: true, hook: 'pull' },
  // The dagger's grapple: the left hand seizes him (a clinch with one hand), and once it has hold the point is driven up from low
  // under his chin into the throat (or under his arm, through the sights) with his weight leaning on it (`then`, grappling.js
  // holdClinch: the hold's art), laid into the gap as a finisher's is (`placed`).
  artGrapple: { kind: 'clinch', art: true, hands: ['l'], duration: 3, cost: 0.1, then: 'artGrappleStab' },
  artGrappleStab: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', art: true, placed: 0.8, from: { hand: [-0.1, 0.5, -0.1], dir: [1, 0.4, 0] }, windup: 0.12, extendUntil: 0.34, duration: 0.6, twist: -0.6, lean: 0.15, shift: 0.1, depth: 0.15, step: 0.5, extendShare: 0.6, cost: 0.06, mass: { arm: 0.85, body: 0.25 }, rotation: 0.5, zones: ['throat', 'armpit', 'head'], reach: 'close' },
  // The liver hook: the lead hand looped low into his right side under his raised guard, the knees dipping deep and the body
  // leaning over into it (`dip`, `lean`) so the fist comes in under his elbow, the hips wound first and turning through behind it.
  artLiverHook: { kind: 'strike', limb: 'lHand', path: 'hook', art: true, windup: 0.2, extendUntil: 0.42, duration: 0.75, twist: 0.95, coil: 0.5, lean: 0.3, dip: 0.3, shift: 0.1, step: 1.2, stepLead: 0.05, cost: 0.1, mass: { arm: 0.75, body: 0.06 }, rotation: 1.2, zones: ['body'], reach: 'close', bodyAt: 0.3 },
  // The hip throw: seize him (both hands, a clinch) and, once held, turn in and throw him (grappling.js: judo's over the
  // shoulder, physics/grappling.js shoulderThrow; else over the hip, throwFromHold).
  artHipThrow: { kind: 'clinch', art: true, duration: 3, cost: 0.1, throw: true },
  // The spinning kick: the hips wound and the body spun right round on the standing foot, the heel brought round into his body
  // (his head if it is the body's to have).
  artSpinKick: { kind: 'strike', limb: 'rFoot', path: 'roundhouse', art: true, windup: 0.28, extendUntil: 0.56, duration: 1.05, twist: -2.2, coil: 0.4, lean: -0.3, step: 1.4, cost: 0.12, mass: { leg: 0.65, body: 0.05 }, rotation: 1.7, zones: ['body', 'head'], reach: 'leg' },
  // The teep as an art: the lead knee drawn up and the sole driven into his belly, the hips thrust in behind it (`push`): a man
  // crowding in is put back off.
  artTeep: { kind: 'strike', limb: 'lFoot', path: 'teep', art: true, windup: 0.2, extendUntil: 0.42, duration: 0.8, twist: 0.2, coil: 0.3, lean: -0.22, step: 0.8, cost: 0.1, mass: { leg: 0.55, body: 0.2 }, rotation: 0.5, push: true, zones: ['body'], reach: 'leg' },
  // The shield's art: the boss punched into him with a step and the body behind it (the bash), and as he rocks on it the blade
  // (`then`): a cut over the shield's rim, or a thrust past it for a weapon made to thrust.
  artShieldBash: { kind: 'strike', limb: 'lHand', path: 'straight', bash: true, art: true, windup: 0.16, extendUntil: 0.38, duration: 0.7, twist: 0.5, coil: 0.4, lean: 0.2, shift: 0.14, step: 1.8, stepLead: 0.04, cost: 0.1, contactSeconds: 0.02, mass: { arm: 0.85, body: 0.3 }, push: true, rotation: 0.4, zones: ['body', 'head'], reach: 'arm', then: 'artShieldCut', thenAt: 0.45 },
  artShieldBashThrust: { kind: 'strike', limb: 'lHand', path: 'straight', bash: true, art: true, windup: 0.16, extendUntil: 0.38, duration: 0.7, twist: 0.5, coil: 0.4, lean: 0.2, shift: 0.14, step: 1.8, stepLead: 0.04, cost: 0.1, contactSeconds: 0.02, mass: { arm: 0.85, body: 0.3 }, push: true, rotation: 0.4, zones: ['body', 'head'], reach: 'arm', then: 'artShieldThrust', thenAt: 0.45 },
  artShieldCut: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'swing', grip: 'one', art: true, from: { hand: [0.0, 0.92, -0.2], dir: [-0.55, 0.65, -0.45] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.28, 0.48, 0.14], dir: [0.5, -0.6, 0.45] }, windup: 0.08, extendUntil: 0.3, duration: 0.62, twist: -0.7, lean: 0.14, shift: 0.08, step: 1.2, cost: 0.04, mass: { arm: 0.7, body: 0.08 }, rotation: 0.8, zones: ['head', 'body'], reach: 'weapon', contactAt: 0.75 },
  artShieldThrust: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', art: true, from: { hand: [0.08, 0.6, -0.14], dir: [1, 0.1, 0.05] }, windup: 0.06, extendUntil: 0.3, duration: 0.55, twist: -0.7, lean: 0.18, shift: 0.12, depth: 0.3, step: 1.6, cost: 0.03, mass: { arm: 0.7, body: 0.1 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  // The thrusting sword's and the dagger's art (a flèche): the hips wound back (`coil`), then a long running lunge, the back
  // foot driving the body in behind the point, a fifth of him behind it, as a spear's art puts a third behind its own.
  artFleche: { kind: 'strike', limb: 'rHand', path: 'blade', mode: 'thrust', grip: 'one', art: true, from: { hand: [0.12, 0.66, -0.16], dir: [1, 0.05, 0.02] }, windup: 0.18, extendUntil: 0.46, duration: 0.85, twist: -1, coil: 0.4, lean: 0.35, shift: 0.28, depth: 0.45, step: 3, extendShare: 0.6, cost: 0.12, mass: { arm: 0.6, body: 0.2 }, rotation: 0.4, zones: ['body', 'head'], reach: 'weapon', lunge: 0.2, counterArm: [-0.3, 0.74, 0.14] },
  // The empty hand's art: the overhand right, looped over his guard. The hips wound back (`coil`), a step in launched by the
  // legs a moment first (`stepLead`), the shoulder and the body dropping in behind the fist (`dip`, `lean`): the whole of
  // him turning through it, more of his weight behind it than a cross from where he stands has.
  artOverhand: { kind: 'strike', limb: 'rHand', path: 'straight', art: true, windup: 0.22, extendUntil: 0.46, duration: 0.78, twist: -1.05, coil: 0.5, lean: 0.25, dip: 0.06, shift: 0.18, step: 1.6, stepLead: 0.05, cost: 0.1, mass: { arm: 0.75, body: 0.05 }, rotation: 1, zones: ['head', 'body'], reach: 'arm' },
  // The kicker's art: a roundhouse with the hips wound back first and a step across to launch it, the whole body turning
  // through the shin.
  artRoundhouse: { kind: 'strike', limb: 'rFoot', path: 'roundhouse', art: true, windup: 0.2, extendUntil: 0.46, duration: 0.95, twist: -1.45, coil: 0.5, lean: -0.26, step: 1.2, cost: 0.12, mass: { leg: 0.6, body: 0.04 }, rotation: 1.55, zones: ['body', 'head'], reach: 'leg' },
  // An ape's art: the arm flung right up and the whole trunk brought down behind it, a lunge carrying him in.
  artSlam: { kind: 'strike', limb: 'rHand', path: 'club', art: true, windup: 0.26, extendUntil: 0.5, duration: 0.85, twist: -0.5, coil: 0.4, lean: 0.3, dip: 0.12, shift: 0.12, step: 1.4, cost: 0.1, mass: { arm: 0.9, body: 0.07 }, rotation: 0.5, contactSeconds: 0.012, zones: ['head', 'body'], reach: 'close' },
  // Whole-body moves.
  // A charge runs until it meets the other body or runs out of steam.
  rush: { kind: 'rush', duration: 1.2, cost: 0.05 },
  clinch: { kind: 'clinch', duration: 3, cost: 0.02 },
  // A shot at the legs (the double leg; kind 'shoot'): a level change and a drive in at the hips, decided there (physics/grappling.js shootStep).
  takedown: { kind: 'shoot', duration: 0.7, cost: 0.035 },
  // The collar tie: one hand (`hands`) clamped on the back of his neck,
  // pulling his head onto the free hand's punches; held longer.
  collarTie: { kind: 'clinch', hands: ['l'], duration: 7, cost: 0.016 },
  // The rear hand looped round: the brawler's hook, in close or held.
  rHook: { kind: 'strike', limb: 'rHand', path: 'hook', windup: 0.1, extendUntil: 0.32, duration: 0.5, twist: -0.6, shift: 0.02, cost: 0.026, mass: { arm: 0.6, body: 0.014 }, rotation: 1.4, zones: ['head', 'body'], reach: 'close' },
  // An ape's blows (silverbacks and chimpanzees fighting): no boxing. The
  // arm flung up and brought down on him like a club (`club`): the fist's
  // fleshy heel and the forearm, a longer contact than the knuckles' and
  // no knuckle to break (`contactSeconds`), the shoulders and the trunk
  // coming down behind it. And the open hand swung round in a wide swipe
  // (`swipe`), a slap that bowls a man over more than it hurts (`harm`).
  clubR: { kind: 'strike', limb: 'rHand', path: 'club', windup: 0.16, extendUntil: 0.38, duration: 0.62, twist: -0.25, lean: 0.2, dip: 0.05, shift: 0.05, cost: 0.026, mass: { arm: 0.8, body: 0.04 }, rotation: 0.5, contactSeconds: 0.012, zones: ['head', 'body'], reach: 'close' },
  clubL: { kind: 'strike', limb: 'lHand', path: 'club', windup: 0.16, extendUntil: 0.38, duration: 0.62, twist: 0.25, lean: 0.2, dip: 0.05, shift: 0.05, cost: 0.026, mass: { arm: 0.8, body: 0.04 }, rotation: 0.5, contactSeconds: 0.012, zones: ['head', 'body'], reach: 'close' },
  swipeR: { kind: 'strike', limb: 'rHand', path: 'swipe', windup: 0.12, extendUntil: 0.34, duration: 0.56, twist: -0.75, shift: 0.04, cost: 0.024, mass: { arm: 0.7, body: 0.02 }, rotation: 1.4, push: true, shove: 0.3, harm: 0.6, contactSeconds: 0.018, zones: ['head', 'body'], reach: 'arm' },
  swipeL: { kind: 'strike', limb: 'lHand', path: 'swipe', windup: 0.12, extendUntil: 0.34, duration: 0.56, twist: 0.75, shift: 0.04, cost: 0.024, mass: { arm: 0.7, body: 0.02 }, rotation: 1.4, push: true, shove: 0.3, harm: 0.6, contactSeconds: 0.018, zones: ['head', 'body'], reach: 'arm' },
};

// Bare strikes do blunt harm; a weapon move's harm splits into blunt, cut
// and pierce by the weapon and how its contact lands (weapons.js).
// Defences, each a timed posture change the physics carries out.

// A move done with the other arm: the same path mirrored across the body
// (for a weapon in the left hand: the combat bot's forearm shotgun, swung as
// a mace; the wakizashi in the left hand of two swords).
function mirrored(move, change = {}) {
  const flip = (v) => v && [v[0], v[1], -v[2]];
  const place = (at) => at && { hand: flip(at.hand), dir: flip(at.dir) };
  return { ...move, limb: move.limb.replace(/^r/, 'l'), twist: -(move.twist ?? 0), from: place(move.from), to: place(move.to), mid: flip(move.mid), ...change };
}
for (const name of ['maceOverhead', 'maceSide']) MOVES[`${name}Left`] = mirrored(MOVES[name]);
// The wakizashi's cut and thrust: the katana's, in the left hand, a shorter blade quicker still.
MOVES.wakiKesa = mirrored(MOVES.kataKesa, { windup: 0.08, extendUntil: 0.26, duration: 0.5, cost: 0.018, twist: 0.3 });
MOVES.wakiTsuki = mirrored(MOVES.kataTsuki, { windup: 0.05, extendUntil: 0.25, duration: 0.46, step: 1.4, cost: 0.017 });
// A torch's thrust (STYLES.torchSword, weapons.js torch): the left hand drives the burning head into him, a little past the cloth
// (`depth`), and holds it there (out by `extendUntil`, kept on him to `duration`: ~0.65 s pressed, as a man means to set another
// alight, where a blow is struck and drawn back), at his trunk, following him once it is on him (`holds`: physics.js
// updateIntent); a stick's blow as it lands. Whatever the flames do in that time is theirs (physics/flame.js searClothes).
MOVES.torchThrust = mirrored(MOVES.kataTsuki, { windup: 0.06, extendUntil: 0.28, duration: 0.95, depth: 0.15, step: 0.5, cost: 0.02, zones: ['body'], holds: true });
// Both at once: the katana's cut across the line of the wakizashi's thrust
// (the thrust first, the cut a moment behind it: the hands do not cross);
// and high and low, the katana at the head while the wakizashi takes the leg.
MOVES.kesaTsuki = { ...MOVES.kataKesa, with: 'wakiTsuki', withDelay: -0.04, duration: 0.62, cost: 0.036 };
MOVES.jodanGedan = { ...MOVES.kataShomen, with: 'wakiLow', withDelay: 0.06, duration: 0.62, cost: 0.036 };

export const DEFENCES = {
  guard: { seconds: 0.5 }, // gloves tight to the face, elbows in
  slip: { seconds: 0.32 }, // head off the line, to one side
  roll: { seconds: 0.45 }, // dip under and come up on the other side
  parry: { seconds: 0.25 }, // lead hand slaps the incoming glove aside
  leanBack: { seconds: 0.4 }, // trunk back out of range: the answer to a head kick
  check: { seconds: 0.45 }, // lead knee up, shin out: the answer to a low kick
  stepBack: { seconds: 0.35 },
  // Off the line: one quick step to the side (`side`), the body taken out of
  // the path of a long point rather than back along it. `step` × his
  // footwork speed (legs, gear: a lunge's step is 1.4–2.6), at what his legs
  // can accelerate; nothing else is done with the feet while it lasts.
  sidestep: { seconds: 0.45, step: 1.6 },
  // The weapon brought across the line of the incoming strike, to meet it.
  weaponBlock: { seconds: 0.45 },
  // The shield punched out towards the incoming strike.
  shieldBlock: { seconds: 0.45 },
};

/**
 * Styles. `cadence` is the style's rhythm (see the AI): relative lengths of
 * spells of working and of moving, the share of attacks thrown in bursts,
 * and how much it circles. `stance` shapes the guard (blade angle, crouch, stance width,
 * how upright), `idle` the constant motion, `attacks` and `defences` the
 * AI's mix (relative weights), `rushChance` how often it charges (per s).
 */
// The jian's stance, as the Ming manuals and the forms carry it. The sword arm held well out before him (`weaponGuard`), the
// point up at the man's face and throat: the jian is a thrusting and slicing blade, and the hand out in front keeps his
// wrist and point between them (Mao Yuanyi, Wubei zhi, 1621, the "Korean sword manual" (Chaoxian shifa) it preserves, and
// Wu Shu's Shoubi lu, 1678: the guards are named for the point's line). The empty hand in the sword-finger (jian zhi: two
// fingers straight, the others folded) held up behind and above the head (`offGuard.hand`), the counterweight of the forms
// (Wudang and Sancai jian and the Chang quan sword routines of the 1950s textbooks keep it), which swings out against the
// sword arm (`counter`) as the blade goes out and comes back to it with the blade. Waiting, the weight sits a little back on
// the bent rear leg (`weight`, towards the empty or cat stance, xu bu: the front foot light, ready to step in; a fighting guard
// keeps less of it than the forms' posture, which sits nearly all on the rear leg), the knees well bent; the
// thrust is made in the bow stance (`lunge`, gong bu: the front knee bent over the foot, the rear leg driven straight, the
// weight forward), its depth whatever his legs hold.
const JIAN_STANCE = {
  stance: { blade: 0.6, crouch: 0.075, width: 1.18, lean: 0.05, guardHeight: 0, weight: -0.15, lunge: { weight: 0.4, crouch: 0.1, lean: 0.1 } },
  weaponGuard: { hand: [0.22, 0.67, -0.07], dir: [1, 0.2, 0.05] },
  offGuard: { hand: [-0.11, 0.99, 0.1], counter: 0.55 },
};

// How a shooter fights: keeps away, steps back from a rush, presses nobody.
const STAND_OFF = {
  defences: { stepBack: 0.7, guard: 0.3 },
  defendChance: 0.4,
  headMovement: 0.1,
  plans: { outboxer: 2, counter: 1, pressure: 0.2, brawler: 0.1 },
  pressure: 0,
};

// The bow, shared by the long bow and the steppe composite bow (which differ only in the weapon).
const SHOOTING_STYLES = {
  bow: {
    label: 'Bow', weapon: 'bow', fallback: 'mix',
    ranged: { flee: 3.2, rest: 1, runFor: 1.5, standFor: 1.6, close: 1.5, shotSeconds: 0.7, headShare: 0.2, between: [0.5, 0.8], move: 'loose' },
    cadence: { work: 1.3, move: 0.7, burst: 0.4, mobility: 0.5 },
    stance: { blade: 0.75, crouch: 0.03, width: 1.12, lean: 0.04, guardHeight: -0.02 },
    // The bow low in the left hand, the stave upright.
    weaponGuard: { hand: [0.16, 0.55, 0.14], dir: [0.15, 1, 0] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { loose: 1 },
    tempo: 1,
    defences: { stepBack: 0.7, guard: 0.3 },
    defendChance: 0.45,
    headMovement: 0.1,
    plans: { outboxer: 2, counter: 1, pressure: 0.2, brawler: 0.1 },
    pressure: 0,
  },
};

export const STYLES = {
  boxing: {
    art: 'artOverhand',
    label: 'Boxing',
    cadence: { work: 1.55, move: 0.48, burst: 0.6, mobility: 0.6 },
    stance: { blade: 0.55, crouch: 0.03, width: 1, lean: 0.14, guardHeight: 0 },
    idle: { bounce: 1, sway: 1, rock: 0.2 },
    attacks: { jab: 0.34, cross: 0.26, hook: 0.2, uppercut: 0.12, rush: 0.006 },
    // Punches come in combinations: most attacks open one, and each
    // punch follows the last as soon as the hand is back.
    combos: { 'jab cross': 0.3, 'jab jab cross': 0.14, 'jab cross hook': 0.26, 'cross hook cross': 0.12, 'hook uppercut hook': 0.1, 'jab uppercut cross': 0.08 },
    comboChance: 0.6,
    tempo: 1.8, // rest between attacks, as a share of the AI's default
    defences: { slip: 0.38, roll: 0.3, parry: 0.12, guard: 0.15, stepBack: 0.05 },
    defendChance: 0.85,
    // Head off the centre line, always moving, whenever in range.
    headMovement: 1,
    counter: 0.45, // after slipping a punch, how often the answer comes straight back
    // Which game plans this style leans to (multiplies each plan's weight).
    plans: { pressure: 1.8, brawler: 0.8, outboxer: 0.5, counter: 0.6 },
    pressure: 0.3, // share of the time spent working inside
    // Grappling (physics/grappling.js grapplingOf): the clinch tied up to stop the punching, no more; no sprawl to speak of.
    grappling: 0.15,
  },
  kickboxing: {
    art: 'artRoundhouse',
    label: 'Kickboxing',
    cadence: { work: 1, move: 1, burst: 0.45, mobility: 0.5 },
    stance: { blade: 0.42, crouch: 0.02, width: 1.12, lean: 0.1, guardHeight: 0.01 },
    idle: { bounce: 0.8, sway: 0.8, rock: 0.4 },
    attacks: { jab: 0.22, cross: 0.17, hook: 0.1, uppercut: 0.05, roundhouse: 0.18, lowKick: 0.15, teep: 0.08, rush: 0.008 },
    defences: { guard: 0.3, check: 0.28, leanBack: 0.18, slip: 0.14, stepBack: 0.1 },
    defendChance: 0.38,
    headMovement: 0.4,
    pressure: 0.05,
    // Grappling (physics/grappling.js grapplingOf): a little of the clinch, no ground.
    grappling: 0.25,
  },
  // No training to speak of: wide looping hooks and big rear hands, guard
  // dropping, charging in; defence is covering up or backing off.
  street: {
    art: 'artOverhand',
    label: 'Street',
    cadence: { work: 1.2, move: 0.7, burst: 0.8, mobility: 0.25 },
    stance: { blade: 0.3, crouch: 0.01, width: 0.95, lean: 0.06, guardHeight: -0.05 },
    idle: { bounce: 0.3, sway: 1.3, rock: 0.5 },
    attacks: { jab: 0.12, cross: 0.34, hook: 0.38, uppercut: 0.1, rush: 0.03 },
    combos: { 'cross hook': 0.6, 'hook hook': 0.4 },
    comboChance: 0.3,
    tempo: 1.2,
    defences: { guard: 0.5, stepBack: 0.3, slip: 0.2 },
    defendChance: 0.35,
    headMovement: 0.2,
    counter: 0.1,
    plans: { brawler: 2.5, pressure: 1.2, outboxer: 0.3, counter: 0.2 },
    pressure: 0.25,
    // Grappling (physics/grappling.js grapplingOf): a schoolyard scuffle.
    grappling: 0.1,
  },
  muayThai: {
    art: 'artRoundhouse',
    label: 'Muay Thai',
    cadence: { work: 1.2, move: 0.8, burst: 0.3, mobility: 0.3 },
    // Square and upright, weight back, guard high and long.
    stance: { blade: 0.22, crouch: 0, width: 0.92, lean: 0.03, guardHeight: 0.02 },
    idle: { bounce: 0.25, sway: 0.7, rock: 1 },
    attacks: { jab: 0.1, cross: 0.1, roundhouse: 0.2, lowKick: 0.12, teep: 0.12, knee: 0.14, elbow: 0.1, upElbow: 0.04, clinch: 0.06, rush: 0.005 },
    defences: { check: 0.34, guard: 0.28, leanBack: 0.26, parry: 0.12 },
    defendChance: 0.4,
    headMovement: 0.15,
    // Muay Thai walks forward into the clinch, knees and elbows.
    pressure: 0.35,
    // Grappling (physics/grappling.js grapplingOf): the plum clinch, the knees and the sweeps from it; little of the ground.
    grappling: 0.5,
  },
  // An ordinary person in a fight: square, hands low, swinging wild hooks
  // and crosses at random, one at a time, with poor technique (less of the
  // body behind each blow: `technique`) and poor aim (`aimJitter`, m). No
  // blocking, no slipping: at best a late flinch back (`reactionSlow`, s).
  unskilled: {
    art: 'artOverhand',
    label: 'Unskilled',
    cadence: { work: 1.2, move: 0.6, burst: 0.5, mobility: 0.15 },
    stance: { blade: 0.12, crouch: 0, width: 0.9, lean: 0.02, guardHeight: -0.14 },
    idle: { bounce: 0.1, sway: 1.4, rock: 0.6 },
    attacks: { jab: 0.1, cross: 0.3, hook: 0.35, uppercut: 0.08, lowKick: 0.07, rush: 0.04 },
    comboChance: 0,
    tempo: 1,
    defences: { stepBack: 1 },
    defendChance: 0.15,
    headMovement: 0,
    counter: 0,
    technique: 0.75,
    aimJitter: 0.12,
    reactionSlow: 0.12,
    plans: { brawler: 2.5, pressure: 1, outboxer: 0.3, counter: 0.1 },
    pressure: 0.2,
    // Grappling (physics/grappling.js grapplingOf): none.
    grappling: 0,
  },
  // Sumo: low and wide, hands forward; thrusts, drives and charges to push
  // a man off his feet, and in the clinch (`clinchDrive`) walks him back.
  sumo: {
    art: 'artOverhand',
    label: 'Sumo',
    cadence: { work: 1.5, move: 0.5, burst: 0.75, mobility: 0.2 },
    stance: { blade: 0.05, crouch: 0.07, width: 1.45, lean: 0.22, guardHeight: -0.08 },
    idle: { bounce: 0.1, sway: 0.4, rock: 0.5 },
    attacks: { tsuppariL: 0.12, tsuppariR: 0.12, oshi: 0.12, clinch: 0.55, rush: 0.12 },
    combos: { 'tsuppariL tsuppariR tsuppariL': 0.5, 'tsuppariR tsuppariL oshi': 0.5 },
    comboChance: 0.6,
    tempo: 1,
    defences: { guard: 0.4, parry: 0.4, stepBack: 0.2 },
    defendChance: 0.45,
    headMovement: 0.05,
    plans: { pressure: 2.2, brawler: 1.2, outboxer: 0.2, counter: 0.4 },
    pressure: 0.6,
    clinchDrive: true,
    // The belt hold drives hard (`clinchDriveShare`) and throws: once both
    // hands have held `after` s, a throw comes at `rate` per second (or the
    // drive puts him down first).
    clinchDriveShare: 1.35,
    throws: { after: 0.12, rate: 3 },
    // Grappling (physics/grappling.js grapplingOf): the belt, the push and the throw; a sumo is not taken off his feet lightly.
    grappling: 0.85,
  },
  // Ringen: the wrestling a man in harness or out of it was taught (Ott the Jew, Liechtenauer's school, the fight books of the 1400s),
  // taken up when the weapon in his hands cannot hurt the man before him (ai.js goesToGrips) or let fall by the man played: hands
  // forward and low, both hands driven into his chest to push him over (`oshi`), a grab for the neck and arm (`clinch`), driven
  // in the hold and thrown from it (`clinchDrive`, `throws`: physics/grappling.js). A spent man in deep mud, his legs half held by
  // it and his footing gone (physics.js checkBalance), goes over to it: as the men-at-arms at Agincourt went over under the
  // archers, who were lightly armed and fresh. No weapon of its own (`hidden`: no character fights so from the start).
  ringen: {
    label: 'Wrestling', hidden: true,
    cadence: { work: 1.2, move: 0.9, burst: 0.7, mobility: 0.6 },
    stance: { blade: 0.15, crouch: 0.08, width: 1.3, lean: 0.18, guardHeight: -0.05 },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.4 },
    attacks: { oshi: 0.3, clinch: 0.45, cross: 0.1, rush: 0.15 },
    combos: { 'oshi clinch': 0.6, 'cross clinch': 0.4 },
    comboChance: 0.5,
    tempo: 1,
    defences: { guard: 0.4, stepBack: 0.4, parry: 0.2 },
    defendChance: 0.45,
    headMovement: 0.1,
    plans: { pressure: 2, brawler: 1.2, outboxer: 0.2, counter: 0.3 },
    pressure: 0.5,
    clinchDrive: true,
    clinchDriveShare: 1.1,
    throws: { after: 0.4, rate: 1.5 },
    // Grappling (physics/grappling.js grapplingOf): the fight books' throws and holds.
    grappling: 0.8,
  },
  // Clinch brawling (Frye–Takayama): square and forward, guard low; grabs
  // the back of the neck with one hand (`collarTie`) and hammers hooks and
  // uppercuts with the other (`clinchStrikes`), face to face, trading.
  clinchBrawl: {
    art: 'artOverhand',
    label: 'Clinch brawler',
    cadence: { work: 1.8, move: 0.35, burst: 1, mobility: 0.15 },
    stance: { blade: 0.25, crouch: 0.03, width: 1.05, lean: 0.1, guardHeight: -0.04 },
    idle: { bounce: 0.2, sway: 1.1, rock: 0.5 },
    attacks: { cross: 0.14, hook: 0.14, rHook: 0.22, uppercut: 0.08, collarTie: 0.5, takedown: 0.3, rush: 0.02 },
    clinchStrikes: { rHook: 0.5, uppercut: 0.3, cross: 0.2 },
    combos: { 'rHook hook': 0.4, 'cross hook rHook': 0.3, 'hook rHook': 0.3 },
    comboChance: 0.4,
    tempo: 0.7,
    defences: { guard: 0.7, stepBack: 0.3 },
    defendChance: 0.2,
    headMovement: 0.05,
    counter: 0.1,
    plans: { brawler: 3, pressure: 1.5, outboxer: 0.1, counter: 0.1 },
    pressure: 0.6,
    // Grappling (physics/grappling.js grapplingOf): a cage wrestler's: the shot at the legs (`takedown`), the clinch, the sprawl, the top position.
    grappling: 0.85,
  },
  // Passive: will not fight back. Covers up and gets away from whoever is
  // coming at him. Chosen, he stays so; broken by fear (see the AI's
  // `panic`), a fighter falls into it and may come out again.
  passive: {
    label: 'Passive', passive: true,
    cadence: { work: 0.2, move: 2, burst: 0.1, mobility: 1 },
    stance: { blade: 0.2, crouch: 0.07, width: 0.95, lean: -0.04, guardHeight: 0.05 },
    idle: { bounce: 0.1, sway: 1.2, rock: 0.6 },
    attacks: {},
    defences: { guard: 0.75, stepBack: 0.25 },
    defendChance: 0.9,
    headMovement: 0.3,
    plans: { outboxer: 1 },
    pressure: 0,
    // Grappling (physics/grappling.js grapplingOf): none.
    grappling: 0,
  },
  // Mixed: switches every so often between the unarmed styles in `mix`, so
  // it boxes for a while, then kicks, then clinches and knees, then pushes.
  mix: {
    art: 'artOverhand',
    label: 'Mix',
    mix: ['boxing', 'kickboxing', 'muayThai', 'sumo'],
    cadence: { work: 1.2, move: 0.8, burst: 0.55, mobility: 0.5 },
    stance: { blade: 0.45, crouch: 0.03, width: 1.05, lean: 0.12, guardHeight: 0 },
    idle: { bounce: 0.7, sway: 0.8, rock: 0.4 },
    attacks: { jab: 0.3, cross: 0.25, hook: 0.2, roundhouse: 0.1, lowKick: 0.1, rush: 0.005 },
    defences: { guard: 0.3, slip: 0.3, stepBack: 0.2, parry: 0.2 },
    defendChance: 0.6,
    headMovement: 0.5,
    pressure: 0.2,
    // Grappling (physics/grappling.js grapplingOf): a little of each art it switches between.
    grappling: 0.4,
  },
  // A silverback, fought as silverbacks fight each other (filmed fights between captive males; Schaller's and Fossey's field
  // accounts): on all fours, as its body goes (physics/quadruped.js: the stance, the walk and the gallop are its build's, not
  // this style's), rearing up only to strike or grapple. Before it closes it displays (`display`, physics/display.js): the
  // strut, walking stiffly side-on across in front of him, or the chest-beat reared up; then the charge, from well out
  // (`chargeFrom` m: the gallop on its knuckles, its whole weight behind it, bowling a man over: `rush`). Up on its legs it
  // clubs down on him with fist and forearm, the trunk coming down behind the arm, and swipes him with the open hand; it wraps
  // its arms round him, drags and shoves him about and throws him down (`clinch`, `clinchDrive`, `throws`), or holds him with
  // one arm and clubs him with the other (`collarTie`, `clinchStrikes`); holding him, standing or pinned under it, it bites
  // (`bite`: when and where; the jaw's force and the canines' depth are its body's, body.js PRESETS.gorilla `build.bite`).
  // Its strength and speed are its body's too: nothing here multiplies them. No craft in defence but to cover and back off.
  gorilla: {
    art: 'artSlam',
    label: 'Gorilla',
    cadence: { work: 1.6, move: 0.45, burst: 1, mobility: 0.2 },
    stance: { blade: 0.1, crouch: 0.1, width: 1.35, lean: 0.34, guardHeight: -0.22 },
    idle: { bounce: 0.15, sway: 1.2, rock: 0.7 },
    attacks: { clubR: 0.2, clubL: 0.14, swipeR: 0.13, swipeL: 0.1, oshi: 0.08, collarTie: 0.12, clinch: 0.1, rush: 0.3 },
    combos: { 'clubL clubR': 0.35, 'swipeL clubR': 0.35, 'swipeR swipeL oshi': 0.3 },
    comboChance: 0.45,
    clinchStrikes: { clubR: 0.8, swipeR: 0.2 },
    clinchDrive: true,
    clinchDriveShare: 1,
    throws: { after: 0.5, rate: 1 },
    // Its canines driven in by the jaw (the force and depth: its body's); the work a bite does is that force over the depth the
    // teeth go in, part a puncture and part a tear (`pierceShare`). Once a hand holds him, a bite `first` s after the grip and
    // then every `every` s, at his neck and shoulders or an arm: in the filmed fights the bites come again and again while
    // the two are locked together, at the shoulder and the neck.
    bite: { first: 0.3, every: 1.2, pierceShare: 0.6 },
    // The display: the strut (`turn` rad off his man, `pace` of its footwork, a few seconds) is the commoner; the chest-beat
    // (`hz` beats a second each hand: the recorded beats run ~5-10 a second in all; a second or two of it).
    display: { rate: 1.2, from: 1.5, every: 6, charge: 8, beat: { weight: 0.4, seconds: 1.6, hz: 3.5 }, strut: { weight: 0.6, seconds: 2.6, pace: 0.6, turn: 1.3 } },
    // The charge from well out: a silverback's rush covers several metres (the filmed charges: from ~5-10 m).
    chargeFrom: 5,
    tempo: 0.85,
    defences: { guard: 0.45, stepBack: 0.4, parry: 0.15 },
    defendChance: 0.3,
    headMovement: 0.05,
    counter: 0.1,
    plans: { brawler: 3, pressure: 1.5, outboxer: 0.1, counter: 0.2 },
    pressure: 0.6,
  },
  // The monkeys and the chimpanzee (body.js PRESETS.macaque, .baboon,
  // .chimp). Each as the gorilla is fought, by what its kind does in a fight:
  // - the rhesus macaque: fast and nervy, all bites. It runs in on all fours (`rush`, `charge`), takes hold
  //   of what of him it can reach (his leg: `bite.low`, physics/grappling.js clinchGrip) and bites again and
  //   again, quick shallow slashes of short canines (~1.2 cm), scratching and slapping with its hands
  //   (`swipe`: a slap; nails are not modelled as an edge), darting off when struck (`stepBack`).
  // - the chacma baboon: a male's fight is its canines (~4 cm), slashed in and pulled out; it lunges and
  //   grabs and bites, hangs on, bites again (the way it kills a dog or a leopard).
  // - the chimpanzee: Goodall's attacks: the charge, the grab, beating him with its arms, biting the
  //   hands, the face, the feet (Travis, Moe: the attacks on people), drags and throws as the gorilla does.
  // Each runs on all fours as its body does (physics/quadruped.js), rearing up to strike and grab.
  // Bites: the jaw's force and the canines' depth are the body's (body.js `build.bite`); here `slash`, the gash torn as the head is wrenched back (a baboon's canine slashes
  // are long, ~5-10 cm; a macaque's and a chimpanzee's bites shorter tears); how often, as quick as the kind
  // bites (a macaque in a frenzy two a second).
  macaque: {
    art: 'artSlam',
    label: 'Rhesus macaque',
    cadence: { work: 1.8, move: 0.9, burst: 1, mobility: 0.9 },
    stance: { blade: 0.1, crouch: 0.08, width: 1.3, lean: 0.25, guardHeight: -0.25 },
    idle: { bounce: 0.6, sway: 1.2, rock: 0.8 },
    attacks: { swipeR: 0.16, swipeL: 0.14, clinch: 0.3, rush: 0.4 },
    combos: { 'rush clinch': 0.7, 'swipeL swipeR': 0.3 },
    comboChance: 0.6,
    clinchStrikes: { swipeR: 1 },
    bite: { first: 0.15, every: 0.45, slash: 0.03, low: true },
    tempo: 0.6,
    defences: { stepBack: 0.7, guard: 0.3 },
    defendChance: 0.45,
    headMovement: 0.3,
    counter: 0.2,
    plans: { brawler: 2, pressure: 2, outboxer: 0.3, counter: 0.3 },
    pressure: 0.7,
  },
  baboon: {
    art: 'artSlam',
    label: 'Chacma baboon',
    cadence: { work: 1.7, move: 0.8, burst: 1, mobility: 0.7 },
    stance: { blade: 0.1, crouch: 0.08, width: 1.3, lean: 0.25, guardHeight: -0.22 },
    idle: { bounce: 0.4, sway: 1.2, rock: 0.7 },
    attacks: { swipeR: 0.14, swipeL: 0.1, clubR: 0.08, clinch: 0.3, rush: 0.38 },
    combos: { 'rush clinch': 0.7, 'swipeL clubR': 0.3 },
    comboChance: 0.55,
    clinchStrikes: { swipeR: 0.6, clubR: 0.4 },
    clinchDrive: true,
    clinchDriveShare: 0.5,
    bite: { first: 0.2, every: 0.8, slash: 0.08, low: true },
    tempo: 0.7,
    defences: { stepBack: 0.6, guard: 0.4 },
    defendChance: 0.4,
    headMovement: 0.2,
    counter: 0.15,
    plans: { brawler: 2.5, pressure: 2, outboxer: 0.2, counter: 0.3 },
    pressure: 0.7,
  },
  chimp: {
    art: 'artSlam',
    label: 'Chimpanzee',
    cadence: { work: 1.7, move: 0.6, burst: 1, mobility: 0.45 },
    stance: { blade: 0.1, crouch: 0.12, width: 1.3, lean: 0.3, guardHeight: -0.2 },
    idle: { bounce: 0.3, sway: 1.2, rock: 0.8 },
    attacks: { clubR: 0.16, clubL: 0.12, swipeR: 0.12, swipeL: 0.08, collarTie: 0.12, clinch: 0.16, rush: 0.3 },
    combos: { 'rush clinch': 0.4, 'clubL clubR': 0.3, 'swipeL clubR': 0.3 },
    comboChance: 0.5,
    clinchStrikes: { clubR: 0.7, swipeR: 0.3 },
    clinchDrive: true,
    clinchDriveShare: 1,
    throws: { after: 0.6, rate: 0.7 },
    bite: { first: 0.25, every: 1, slash: 0.04, low: true },
    tempo: 0.8,
    defences: { guard: 0.4, stepBack: 0.45, parry: 0.15 },
    defendChance: 0.3,
    headMovement: 0.1,
    counter: 0.1,
    plans: { brawler: 3, pressure: 1.5, outboxer: 0.1, counter: 0.2 },
    pressure: 0.6,
  },
  // Weapon styles: `weapon` is what is carried; `weaponGuard` where the
  // main hand rests (heights, local) and where the weapon points. Knocked
  // out of the hand, the fighter boxes.
  baton: {
    label: 'Police baton', weapon: 'baton',
    cadence: { work: 1, move: 0.8, burst: 0.55, mobility: 0.45 },
    stance: { blade: 0.42, crouch: 0.02, width: 1.05, lean: 0.08, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.78, -0.13], dir: [-0.15, 1, -0.1] },
    idle: { bounce: 0.4, sway: 0.8, rock: 0.4 },
    attacks: { overhand: 0.34, forehand: 0.26, legSwing: 0.14, poke: 0.12, jab: 0.14 },
    tempo: 0.9,
    defences: { weaponBlock: 0.35, guard: 0.3, stepBack: 0.35 },
    defendChance: 0.5,
    headMovement: 0.2,
    plans: { pressure: 1.8, brawler: 1.4, outboxer: 0.4, counter: 0.5 },
    pressure: 0.25,
  },
  longsword: {
    label: 'Long sword', weapon: 'longsword',
    cadence: { work: 1.4, move: 0.6, burst: 0.75, mobility: 0.6 },
    stance: { blade: 0.4, crouch: 0.04, width: 1.2, lean: 0.06, guardHeight: 0 },
    // Pflug: hilt at the hip, point at the opponent's face.
    weaponGuard: { hand: [0.17, 0.55, -0.03], dir: [1, 0.55, 0] },
    idle: { bounce: 0.2, sway: 0.5, rock: 0.3 },
    attacks: { oberhau: 0.3, zwerchhau: 0.25, unterhau: 0.15, lunge: 0.3 },
    // Cuts chained one into the next.
    combos: { 'oberhau zwerchhau': 0.35, 'zwerchhau unterhau oberhau': 0.25, 'oberhau lunge': 0.2, 'unterhau oberhau': 0.2 },
    comboChance: 0.55,
    tempo: 1,
    // The blade meets what comes: it blocks, and an edge met cuts.
    defences: { weaponBlock: 0.7, stepBack: 0.25, guard: 0.05 },
    defendChance: 0.8,
    headMovement: 0.1,
    plans: { outboxer: 1.4, counter: 1.2, pressure: 0.8, brawler: 0.4 },
    pressure: 0.05,
  },
  katana: {
    label: 'Katana', weapon: 'katana',
    cadence: { work: 1.2, move: 0.8, burst: 0.7, mobility: 0.55 },
    stance: { blade: 0.15, crouch: 0.05, width: 1.15, lean: 0.03, guardHeight: 0 },
    // Hands before the navel, blade held upright.
    weaponGuard: { hand: [0.17, 0.6, -0.03], dir: [0.3, 1, 0.05] },
    idle: { bounce: 0.1, sway: 0.3, rock: 0.2 },
    attacks: { shomen: 0.25, kesagiri: 0.25, gyakuKesa: 0.15, yokogiri: 0.15, kiriage: 0.1, tsuki: 0.1 },
    combos: { 'kesagiri gyakuKesa': 0.35, 'kiriage kesagiri': 0.2, 'shomen tsuki': 0.2, 'yokogiri shomen': 0.25 },
    comboChance: 0.5,
    tempo: 1.1,
    defences: { weaponBlock: 0.7, stepBack: 0.25, guard: 0.05 },
    defendChance: 0.8,
    headMovement: 0.1,
    plans: { counter: 1.4, outboxer: 1.2, pressure: 0.8, brawler: 0.4 },
    pressure: 0.05,
  },
  // The rōnin's katana: the same cuts, fought to finish it — he presses in,
  // strings cuts together and rests little, rushes in to close, and waits
  // less on the counter than a retainer drilled to keep his line.
  ronin: {
    label: 'Rōnin', weapon: 'katana',
    cadence: { work: 1.6, move: 0.95, burst: 0.9, mobility: 0.75 },
    stance: { blade: 0.2, crouch: 0.08, width: 1.2, lean: 0.07, guardHeight: 0 },
    weaponGuard: { hand: [0.17, 0.6, -0.03], dir: [0.3, 1, 0.05] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.25 },
    attacks: { shomen: 0.22, kesagiri: 0.27, gyakuKesa: 0.17, yokogiri: 0.14, kiriage: 0.1, tsuki: 0.1, rush: 0.04 },
    combos: { 'kesagiri gyakuKesa': 0.3, 'kesagiri gyakuKesa shomen': 0.25, 'kiriage kesagiri': 0.15, 'tsuki shomen': 0.15, 'yokogiri kesagiri': 0.15 },
    comboChance: 0.7,
    tempo: 0.75,
    defences: { weaponBlock: 0.65, stepBack: 0.2, guard: 0.15 },
    defendChance: 0.65,
    headMovement: 0.1,
    plans: { pressure: 1.8, brawler: 0.8, counter: 0.6, outboxer: 0.4 },
    pressure: 0.45,
  },
  // Two swords (nitō: Musashi's Niten Ichi-ryū): the katana in the right hand
  // alone (`grip` one), the wakizashi in the left (`offWeapon`, its guard
  // `offGuard`), both points forward at him. Either blade cuts and thrusts;
  // both at once (kesaTsuki, jodanGedan); the short one beats his blade aside and
  // the long one goes into the gap (wakiBeat). A strike seen coming is met
  // with one blade while the other cuts (`riposte`: that share of the times
  // he answers one, and the moves: the blade struck with is the riposte's,
  // the other parries; AI). One blade left, he fights with it alone: the
  // katana in both hands as a rōnin (`single`), or, the katana lost, the
  // wakizashi in his sword hand.
  // Two swords fought to overwhelm: both blades always busy, long runs, little rest, pressing in.
  // Fought as quick slashing (the user's call, 2026-11-09): each blade cutting in turn, one hand behind each (kataKesa,
  // wakiKesa: cheaper and quicker than a cut in both hands), about seven in ten of his attacks (was four); the thrusts, the
  // beat and both blades at once (the dearest moves, ~0.032-0.036) seldom: ~0.023 of stamina a stroke (was ~0.029), and
  // less rest between them (`tempo` 0.55, was 0.65). Shallow cuts of one arm: the bane of a man in cloth, little to one in a dō.
  nito: {
    label: 'Nitō (two swords)', weapon: 'katana', grip: 'one', offWeapon: 'wakizashi', single: 'ronin',
    cadence: { work: 1.8, move: 0.95, burst: 1.0, mobility: 0.75 },
    stance: { blade: 0.12, crouch: 0.08, width: 1.2, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.2, 0.64, -0.12], dir: [0.7, 0.65, 0.12] },
    offGuard: { hand: [0.22, 0.56, 0.13], dir: [0.85, 0.35, -0.18] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.25 },
    attacks: { kataKesa: 0.24, kataGyaku: 0.16, kataYoko: 0.1, wakiKesa: 0.14, kataShomen: 0.06, kataTsuki: 0.05, wakiTsuki: 0.05, wakiBeat: 0.08, kesaTsuki: 0.04, jodanGedan: 0.04, rush: 0.04 },
    combos: { 'kataKesa wakiKesa': 0.25, 'wakiKesa kataGyaku': 0.2, 'kataKesa wakiKesa kataGyaku': 0.2, 'kataYoko wakiKesa': 0.1, 'wakiBeat kataGyaku': 0.1, 'wakiTsuki kataKesa': 0.15 },
    comboChance: 0.75,
    tempo: 0.55,
    defences: { weaponBlock: 0.75, stepBack: 0.2, guard: 0.05 },
    defendChance: 0.6,
    riposte: { chance: 0.65, moves: { kataKesa: 0.35, kataTsuki: 0.25, kataGyaku: 0.15, wakiTsuki: 0.25 } },
    headMovement: 0.1,
    plans: { pressure: 1.9, counter: 0.9, brawler: 0.7, outboxer: 0.4 },
    pressure: 0.55,
  },
  // A night's round with a torch (levelmode/presets.js torchSamurai): the katana in the right hand alone (`grip` one), a
  // pitch-pine torch in the left (`offWeapon`, weapons.js torch), held up beside his head and a little ahead (`offGuard`: its
  // flames over his shoulder's height, lighting the way, its head clear of his own kit). He fights with both as the nitō does
  // (the second blade's machinery, physics.js armOffHand, bladeFor): the left hand's thrust is the torch's
  // burning head driven into the man and held on him (torchThrust), the katana cuts one-handed. The torch first (half his
  // attacks): the hand already out in front, the katana behind it. What the flames do to cloth is the touch's
  // (physics/flame.js searClothes), never the move's. Without the torch, the katana in both hands (`single`).
  torchSword: {
    label: 'Katana and torch', hidden: true, weapon: 'katana', grip: 'one', offWeapon: 'torch', single: 'ronin',
    cadence: { work: 1.6, move: 0.95, burst: 0.9, mobility: 0.75 },
    stance: { blade: 0.12, crouch: 0.08, width: 1.2, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.2, 0.62, -0.12], dir: [0.7, 0.65, 0.12] },
    offGuard: { hand: [0.16, 0.66, 0.17], dir: [0.45, 0.88, 0.12] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.25 },
    attacks: { torchThrust: 0.5, kataKesa: 0.2, kataGyaku: 0.1, kataTsuki: 0.1, kataYoko: 0.1 },
    combos: { 'torchThrust kataKesa': 0.4, 'torchThrust torchThrust': 0.3, 'kataKesa torchThrust': 0.3 },
    comboChance: 0.5,
    tempo: 0.7,
    defences: { weaponBlock: 0.65, stepBack: 0.25, guard: 0.1 },
    defendChance: 0.6,
    headMovement: 0.1,
    plans: { pressure: 1.8, brawler: 0.8, counter: 0.6, outboxer: 0.4 },
    pressure: 0.55,
  },
  // Polearms. Each holds the range its reach gives (see the AI), and fights
  // mixed when it loses its weapon. `rangeInside`: how far inside his own
  // reach he likes to stand (a spearman, at the very point).
  warhammer: {
    label: 'War hammer', weapon: 'warhammer',
    cadence: { work: 1.2, move: 0.8, burst: 0.45, mobility: 0.35 },
    stance: { blade: 0.45, crouch: 0.05, width: 1.25, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.15, 0.6, -0.06], dir: [0.55, 0.85, 0] },
    idle: { bounce: 0.1, sway: 0.4, rock: 0.3 },
    attacks: { hammerOverhead: 0.4, hammerSide: 0.35, hammerThrust: 0.25 },
    combos: { 'hammerSide hammerOverhead': 0.5, 'hammerThrust hammerOverhead': 0.5 },
    comboChance: 0.35,
    tempo: 1.2,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.7,
    headMovement: 0.05,
    plans: { pressure: 1.2, brawler: 1, outboxer: 0.8, counter: 0.8 },
    pressure: 0.1,
    rangeInside: 0.15,
  },
  naginata: {
    label: 'Naginata', weapon: 'naginata',
    cadence: { work: 1.2, move: 0.8, burst: 0.65, mobility: 0.6 },
    stance: { blade: 0.4, crouch: 0.05, width: 1.25, lean: 0.05, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.56, -0.06], dir: [1, 0.45, 0] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
    attacks: { naginataSweep: 0.35, naginataCut: 0.25, naginataRising: 0.15, naginataThrust: 0.25 },
    combos: { 'naginataSweep naginataCut': 0.4, 'naginataThrust naginataSweep': 0.35, 'naginataRising naginataCut': 0.25 },
    comboChance: 0.5,
    tempo: 1.1,
    defences: { weaponBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.75,
    headMovement: 0.05,
    plans: { outboxer: 1.4, counter: 1.1, pressure: 0.8, brawler: 0.4 },
    pressure: 0.05,
    rangeInside: 0.2,
  },
  spear: {
    label: 'Spear', weapon: 'longSpear',
    cadence: { work: 1.5, move: 0.6, burst: 0.8, mobility: 0.5 },
    stance: { blade: 0.6, crouch: 0.06, width: 1.3, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.62, -0.08], dir: [1, 0.12, 0] },
    idle: { bounce: 0.2, sway: 0.4, rock: 0.3 },
    attacks: { spearThrust: 0.55, spearJab: 0.35, spearSweep: 0.1 },
    combos: { 'spearJab spearThrust': 0.5, 'spearJab spearJab spearThrust': 0.3, 'spearThrust spearJab': 0.2 },
    comboChance: 0.65,
    tempo: 0.8,
    defences: { weaponBlock: 0.45, stepBack: 0.55 },
    defendChance: 0.75,
    headMovement: 0.05,
    plans: { outboxer: 1.8, counter: 1.2, pressure: 0.5, brawler: 0.2 },
    pressure: 0.02,
    rangeInside: 0.06,
    // The spearman keeps his man where the point lands, near his full reach:
    // too close, the shaft, not the point, meets him.
    keepPoint: 1.1,
  },
  // The pikeman: the point held out before the block at chest height, pushed in and drawn back; he keeps
  // his man out at its full length (`keepPoint`), and a man come inside the point has only the shaft
  // against him (the pike's `pointFrom`): he backs off for room, or the files beside and behind him take it.
  pike: {
    label: 'Pike', weapon: 'pike', fallback: 'mix',
    cadence: { work: 1.4, move: 0.55, burst: 0.6, mobility: 0.35 },
    stance: { blade: 0.65, crouch: 0.08, width: 1.35, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [-0.12, 0.6, -0.1], dir: [1, 0.08, 0] },
    idle: { bounce: 0.1, sway: 0.25, rock: 0.2 },
    attacks: { spearThrust: 0.7, spearJab: 0.3 },
    combos: { 'spearJab spearThrust': 0.6, 'spearThrust spearThrust': 0.4 },
    comboChance: 0.5,
    tempo: 0.75,
    defences: { weaponBlock: 0.35, stepBack: 0.65 },
    defendChance: 0.6,
    headMovement: 0,
    plans: { outboxer: 2, counter: 1.2, pressure: 0.4, brawler: 0.1 },
    pressure: 0.02,
    rangeInside: 0.06,
    keepPoint: 1.1,
  },
  // The tournament knight on foot with the lance: he stands his ground and
  // holds his man at the point, thrusts with his weight behind each, and
  // little else; slow in everything (the harness, the helm that cannot turn,
  // the heavy shaft). The long sword when the lance is broken (his kit's sidearm).
  lance: {
    label: 'Lance', weapon: 'lance', fallback: 'mix',
    // Fought to drive it home: he holds the lance's length off and comes on
    // behind the point again and again, a jab to set the line, the couched thrust after it.
    cadence: { work: 1.4, move: 0.75, burst: 0.7, mobility: 0.45 },
    stance: { blade: 0.55, crouch: 0.06, width: 1.25, lean: 0.16, guardHeight: 0 },
    weaponGuard: { hand: [-0.08, 0.58, -0.12], dir: [1, 0.06, 0] },
    idle: { bounce: 0.08, sway: 0.25, rock: 0.2 },
    attacks: { lanceThrust: 0.55, lanceHigh: 0.25, lanceJab: 0.2 },
    combos: { 'lanceJab lanceThrust': 0.5, 'lanceThrust lanceHigh': 0.3, 'lanceJab lanceJab lanceThrust': 0.2 },
    comboChance: 0.5,
    tempo: 1.0,
    defences: { weaponBlock: 0.45, stepBack: 0.25, guard: 0.3 },
    defendChance: 0.5,
    headMovement: 0,
    plans: { pressure: 1.4, outboxer: 1.2, counter: 0.8, brawler: 0.3 },
    pressure: 0.2,
    rangeInside: 0.06,
    // One charge with the lance couched, then the lance at the point (kept: it breaks only on heavy armour, then the sidearm; AI couchedCharge): `move` begun within
    // `couchFrom` m beyond the reach (the point carried in at the run, driven home near him),
    // running in to it from further, backing off for room (at most `backFor` s) when he is over
    // `pointBand` m inside the point.
    couchedCharge: { move: 'lanceCharge', pointBand: 0.6, couchFrom: 1.5, backFor: 1.5 },
    keepPoint: 1.1,
    // A 5.2 kg lance's thrust costs over half again a spear's; still he bursts in with little wind to spare.
    burstAbove: 0.25,
  },
  // The langxian (wolf-brush): its bearer stands at the shields' shoulder and
  // holds the brush out in a raider's face, high, to keep him off and catch
  // his sword in the branches; he jabs the iron head at him and sweeps the
  // brush across, and leaves the killing to the spears. Long spells of
  // holding the point out, few blows; the brush across the line is his guard.
  langxian: {
    label: 'Langxian', weapon: 'langxian', fallback: 'mix',
    cadence: { work: 1.3, move: 0.7, burst: 0.5, mobility: 0.4 },
    stance: { blade: 0.55, crouch: 0.06, width: 1.3, lean: 0.08, guardHeight: 0.05 },
    weaponGuard: { hand: [-0.06, 0.66, -0.12], dir: [1, 0.22, 0] },
    idle: { bounce: 0.1, sway: 0.3, rock: 0.2 },
    // A wall that moves, not a killer (the Jixiao xinshu: the langxian screens the body and entangles, the spears kill):
    // most of what he does is push the brush into the face of a man coming on (the short `spearJab`, the brush presented,
    // 0.5, was 0.45) and sweep it across his weapon to tangle it (`spearSweep` 0.4, was 0.25; physics/brush.js's catch);
    // the long thrust of the steel head is the follow-up, seldom thrown on its own (0.1, was 0.3; ai.js holdWithBrush
    // throws it at a man held in the branches).
    attacks: { spearJab: 0.5, spearSweep: 0.4, spearThrust: 0.1 },
    combos: { 'spearSweep spearJab': 0.6, 'spearJab spearJab': 0.4 },
    comboChance: 0.4,
    // A 4.7 m culm with its brush is slow to bring back across the body: fewer blows (`tempo` 1.25, was 1.1) and a parry
    // less often in time (`defendChance` 0.6, was 0.75; more of it a step back than a block): the long pole's moment of
    // inertia, as physics.js WORLD.weaponTurn caps its swing; toned down on the user's call, 2026-11-12.
    tempo: 1.25,
    defences: { weaponBlock: 0.55, stepBack: 0.45 },
    defendChance: 0.6,
    headMovement: 0,
    plans: { outboxer: 2, counter: 1.2, pressure: 0.3, brawler: 0.1 },
    pressure: 0.02,
    rangeInside: 0.06,
    keepPoint: 1.1,
  },
  knife: {
    label: 'Knife', weapon: 'knife',
    // Close the distance and keep stabbing: long working spells, in flurries.
    cadence: { work: 1.7, move: 0.45, burst: 1, mobility: 0.6 },
    stance: { blade: 0.35, crouch: 0.05, width: 1.05, lean: 0.14, guardHeight: -0.02 },
    weaponGuard: { hand: [0.2, 0.6, -0.09], dir: [1, 0.25, 0.1] },
    idle: { bounce: 0.6, sway: 1.1, rock: 0.4 },
    attacks: { stab: 0.35, upStab: 0.2, highStab: 0.1, jab: 0.2, hook: 0.15 },
    combos: { 'jab stab': 0.3, 'stab stab': 0.25, 'stab stab upStab': 0.2, 'hook upStab stab': 0.15, 'jab stab highStab': 0.1 },
    comboChance: 0.65,
    tempo: 0.75,
    defences: { stepBack: 0.35, slip: 0.25, guard: 0.2, parry: 0.2 },
    defendChance: 0.45,
    headMovement: 0.4,
    plans: { pressure: 2.2, brawler: 1.6, outboxer: 0.3, counter: 0.4 },
    pressure: 0.55,
  },
  // A pistol: keeps his distance (`ranged.keep`, m), raises the gun, aims
  // and fires; with a man inside `ranged.close` he fights mixed with the gun
  // held low, and losing the gun (it goes easily) he fights mixed.
  handgun: {
    label: 'Handgun', weapon: 'pistol', fallback: 'mix',
    // `flee`: closer than this he runs for room, until `rest` m more or for
    // `runFor` s at most, then stands for `standFor` s and shoots; `close`:
    // he drops the gun and fights.
    // `shotSeconds`: the time a shot needs; less than that before he is on him, he runs.
    ranged: { flee: 2.4, rest: 0.8, runFor: 1.5, standFor: 1.2, close: 1.2, shotSeconds: 0.35, headShare: 0.3, between: [0.45, 0.6] },
    cadence: { work: 1.4, move: 0.6, burst: 0.6, mobility: 0.5 },
    // The Chapman stance: bladed a little, feet staggered, knees bent,
    // weight forward over the front foot.
    stance: { blade: 0.42, crouch: 0.06, width: 1.2, lean: 0.14, guardHeight: -0.02 },
    // Low ready: the gun out before the belly, pointed at the floor ahead.
    weaponGuard: { hand: [0.2, 0.6, -0.06], dir: [1, -0.6, 0] },
    idle: { bounce: 0.2, sway: 0.5, rock: 0.2 },
    attacks: { shoot: 1 },
    tempo: 1,
    defences: { stepBack: 0.6, guard: 0.4 },
    defendChance: 0.45,
    headMovement: 0.1,
    plans: { outboxer: 2, counter: 1, pressure: 0.2, brawler: 0.1 },
    pressure: 0,
  },
  // A matchlock: one heavy shot, then a long reload, done only with nobody
  // near (`reloadSafe`, m). Empty, with a man on him (`close`), he lets the
  // gun go and draws his kit's sidearm (a wakizashi, a short sword), or
  // fights with his hands.
  matchlock: {
    label: 'Matchlock', weapon: 'matchlock', fallback: 'mix',
    ranged: { flee: 3, rest: 1, runFor: 1.5, standFor: 1.8, close: 1.6, shotSeconds: 0.8, headShare: 0.15, between: [0.4, 0.4], move: 'fireLong', reloadSafe: 5 },
    cadence: { work: 1.2, move: 0.7, burst: 0.4, mobility: 0.45 },
    // Side-on behind the gun, feet apart, a little crouched.
    stance: { blade: 0.6, crouch: 0.07, width: 1.2, lean: 0.06, guardHeight: -0.02 },
    // Carried at the ready: before the body, the muzzle up and forward.
    weaponGuard: { hand: [0.14, 0.6, -0.1], dir: [0.8, 0.6, 0.12] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { fireLong: 1 },
    tempo: 1,
    ...STAND_OFF,
  },
  // The crossbow: shouldered, laid on the mark, loosed once; then spanned
  // again (~8 s) with room to do it; a man on him, it is dropped for the
  // sidearm. The nu the same, quicker to span.
  crossbow: {
    label: 'Crossbow', weapon: 'crossbow', fallback: 'mix',
    ranged: { flee: 3, rest: 1, runFor: 1.5, standFor: 1.8, close: 1.6, shotSeconds: 0.7, headShare: 0.15, between: [0.4, 0.4], move: 'fireLong', reloadSafe: 4 },
    cadence: { work: 1.2, move: 0.7, burst: 0.4, mobility: 0.45 },
    stance: { blade: 0.55, crouch: 0.07, width: 1.2, lean: 0.06, guardHeight: -0.02 },
    // At the ready: before the body, the nose low and forward.
    weaponGuard: { hand: [0.14, 0.6, -0.1], dir: [0.9, -0.3, 0.1] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { fireLong: 1 },
    tempo: 1,
    ...STAND_OFF,
  },
  // The nu: a man coming on gets the sword well before he arrives (`close`
  // 4 m: some 1.5 s of a running man), not the crossbow in his face.
  // The mounted archer's way (kyūba no michi) on foot: the yumi from as far
  // off as he can; with a man close (`ranged.close`), the bow let fall and
  // the ōdachi drawn (`fallback`), as the great archers of the Hōgen and
  // Heiji wars carried both.
  yumi: {
    label: 'Yumi', weapon: 'yumi', fallback: 'odachi',
    // He stands and shoots (`holdGround`: no backing off, no running), and once a man is in close he charges him (`charge` s at most).
    ranged: { flee: 4, rest: 1, runFor: 1.5, standFor: 1.8, close: 3.2, shotSeconds: 0.75, headShare: 0.2, between: [0.5, 0.8], move: 'loose', holdGround: true, charge: 2.5 },
    cadence: { work: 1.3, move: 0.7, burst: 0.4, mobility: 0.5 },
    stance: { blade: 0.75, crouch: 0.04, width: 1.14, lean: 0.04, guardHeight: -0.02 },
    weaponGuard: { hand: [0.16, 0.55, 0.14], dir: [0.15, 1, 0] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { loose: 1 },
    tempo: 1,
    defences: { stepBack: 0.7, guard: 0.3 },
    defendChance: 0.45,
    headMovement: 0.1,
  },
  nu: {
    label: 'Crossbow (nu)', weapon: 'nu', fallback: 'mix',
    ranged: { flee: 3, rest: 1, runFor: 1.5, standFor: 1.8, close: 4, shotSeconds: 0.7, headShare: 0.15, between: [0.4, 0.4], move: 'fireLong', reloadSafe: 3.5 },
    cadence: { work: 1.2, move: 0.7, burst: 0.4, mobility: 0.45 },
    stance: { blade: 0.55, crouch: 0.07, width: 1.2, lean: 0.06, guardHeight: -0.02 },
    weaponGuard: { hand: [0.14, 0.6, -0.1], dir: [0.9, -0.3, 0.1] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { fireLong: 1 },
    tempo: 1,
    ...STAND_OFF,
  },
  // The AR-15: shouldered, sights up, fired as fast as the sights settle;
  // thirty rounds, then a magazine change with room to make it.
  rifle: {
    label: 'AR-15', weapon: 'rifle', fallback: 'mix',
    ranged: { flee: 2, rest: 0.8, runFor: 1.2, standFor: 2, close: 1.4, shotSeconds: 0.25, headShare: 0.3, between: [0.15, 0.2], move: 'fireRifle', reloadSafe: 3 },
    cadence: { work: 1.4, move: 0.6, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.08, width: 1.15, lean: 0.1, guardHeight: -0.02 },
    // Low ready: the muzzle down and forward, the stock in the shoulder.
    weaponGuard: { hand: [0.16, 0.66, -0.12], dir: [0.9, -0.35, 0.05] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { fireRifle: 1 },
    tempo: 1,
    ...STAND_OFF,
  },
  // The flamethrower (kept out of the style pickers: a kit as well as a style, his tanks on his back; carried by the roster's Sgt.
  // Rourke and built to order in custom mode; physics/flame.js): the wand shouldered as the
  // AR-15 is, the valve opened in bursts (the weapon's `automatic`) at a man within `reach` m (the M2's useful range: it carries
  // further, less surely), walked in on one further; he keeps 3 m off. A man alight past `spareAlight` is spared more fuel (ai.js).
  flamethrower: {
    label: 'Flamethrower', hidden: true, custom: true, packed: true, weapon: 'flamethrower', fallback: 'mix',
    // (`close` 0: fired at any range, never let fall for his hands while it has fuel: it is on its hose.)
    ranged: { flee: 3, rest: 1, runFor: 1.2, standFor: 2, close: 0, shotSeconds: 0.4, headShare: 0, between: [1.4, 1.2], move: 'fireRifle', reloadSafe: Infinity, reach: 19, spareAlight: 0.6, coverDown: true },
    cadence: { work: 1.4, move: 0.6, burst: 0.6, mobility: 0.4 },
    stance: { blade: 0.45, crouch: 0.1, width: 1.2, lean: 0.12, guardHeight: -0.02 },
    weaponGuard: { hand: [0.16, 0.66, -0.12], dir: [0.9, -0.35, 0.05] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { fireRifle: 1 },
    tempo: 1,
    ...STAND_OFF,
  },
  // The pump shotgun: a slow shot, a heavy kick, devastating up close.
  shotgun: {
    label: 'Shotgun', weapon: 'shotgun', fallback: 'mix',
    // The pump worked between shots: about one a second.
    ranged: { flee: 2.2, rest: 0.8, runFor: 1.4, standFor: 1.8, close: 1.4, shotSeconds: 0.4, headShare: 0.1, between: [0.9, 0.5], move: 'firePump', reloadSafe: 4 },
    cadence: { work: 1.3, move: 0.6, burst: 0.5, mobility: 0.45 },
    stance: { blade: 0.55, crouch: 0.08, width: 1.2, lean: 0.12, guardHeight: -0.02 },
    weaponGuard: { hand: [0.16, 0.64, -0.12], dir: [0.9, -0.3, 0.05] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { firePump: 1 },
    tempo: 1,
    ...STAND_OFF,
  },
  // The hoplomachus: spear in the right hand, the parma on the left forearm
  // held out before him. Losing the spear, he draws the gladius.
  hoplomachus: {
    label: 'Hoplomachus', weapon: 'spear', shield: 'parma', fallback: 'gladius',
    cadence: { work: 0.9, move: 1.2, burst: 0.4, mobility: 0.4 },
    stance: { blade: 0.5, crouch: 0.06, width: 1.2, lean: 0.1, guardHeight: 0 },
    // Overhand, raised behind the shield's rim: its hand stays back there (reach 0).
    weaponGuard: { hand: [-0.02, 0.8, -0.18], dir: [1, -0.05, 0.03], reach: 0 },
    // The shield arm: forearm across before the chest.
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.2, sway: 0.5, rock: 0.3 },
    attacks: { spearHigh: 0.5, spearLow: 0.4, shieldBash: 0.1 },
    tempo: 1.5,
    defences: { shieldBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.65,
    headMovement: 0.1,
    plans: { outboxer: 1.5, counter: 1.2, pressure: 0.6, brawler: 0.3 },
    pressure: 0.05,
  },
  // The bow: side-on, keeps away, draws and looses; drops the bow for his
  // sidearm (or his fists) once a man is on him.
  bow: SHOOTING_STYLES.bow,
  // The steppe archer's composite bow: the same loose, a faster arrow.
  steppeBow: { ...SHOOTING_STYLES.bow, label: 'Composite bow', weapon: 'compositeBow' },
  // The Ming soldier's bow (the standard Chinese composite): the same loose, a heavier arrow than the steppe bow's.
  mingBow: { ...SHOOTING_STYLES.bow, label: 'Ming bow', weapon: 'chineseBow' },
  // The foot archer's yumi (an ashigaru's, a samurai's on foot or in the saddle): the same loose as any bow, keeping off and
  // dropping it for his sidearm once a man is on him (the great archer's way, STYLES.yumi, stands and draws the ōdachi).
  // (`ratedAs`: rated as the bow it replaced, roster.js ratingOf, until tools/ratings.js is next run and rates it as itself.)
  archerYumi: { ...SHOOTING_STYLES.bow, label: 'Yumi archer', weapon: 'yumi', ratedAs: 'bow' },
  // The English archer: the war bow from as far as it carries; with a man on him, the bow let fall for
  // what hangs at his belt (his kit's sidearm: a falchion, a mallet, a dagger). He stands and shoots behind
  // his stake (`holdGround`), as the archers at Agincourt did until the French were among them.
  // A heavy war bow is not shot as fast as a light one: an arrow taken from the belt or the ground, nocked, the
  // bow drawn to the ear against ~60 kg and loosed at once (it cannot be held), then a breath: some ten aimed shafts
  // a minute (`between`, s, with the draw's own time: handling.js), six or so kept up for long (the archers' 'twelve a
  // minute' was the most a picked man could loose, not what a line kept up).
  longbow: { ...SHOOTING_STYLES.bow, label: 'Longbow', weapon: 'longbow', ranged: { ...SHOOTING_STYLES.bow.ranged, close: 2.2, holdGround: true, between: [4.6, 2] } },
  // The banner archer: the heavy Manchu bow shot close, as the Jurchen shot it (Qing manuals and the Ming's
  // accounts of Sarhu: within some fifty paces, aimed at the face and the gaps): beyond ~35 m (`reach`) he walks in
  // to make his shot, never backing off as a steppe archer does (`holdGround`); a heavy draw and a heavy arrow, some
  // eight aimed shafts a minute (`between`, with the draw's own time). With a man on him, the bow let fall for the
  // saber at his belt (his kit's sidearm), as the longbowman's.
  manchuBow: { ...SHOOTING_STYLES.bow, label: 'Manchu bow', weapon: 'manchuBow', ranged: { ...SHOOTING_STYLES.bow.ranged, close: 2, holdGround: true, reach: 35, between: [3.4, 2] } },
  // The dao: a one-handed curved sabre, used as a short sword is: cut and thrust in turn.
  dao: {
    label: 'Dao', weapon: 'dao', fallback: 'mix',
    cadence: { work: 1.2, move: 0.8, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.05, width: 1.1, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [0.12, 0.6, -0.1], dir: [1, 0.25, 0.05] },
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusThrust: 0.45, gladiusCut: 0.45, forehand: 0.1 },
    combos: { 'gladiusCut gladiusThrust': 0.6, 'gladiusThrust gladiusCut': 0.4 },
    comboChance: 0.4,
    tempo: 1.2,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.65,
    headMovement: 0.1,
    plans: { pressure: 1.1, counter: 1.1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.15,
  },
  // Sword and shield: the dao in the right hand, a small round shield on
  // the left forearm, held out before him; cuts round and over it.
  // The Temple's brother-knight on foot: the arming sword and the heater,
  // cut and thrust from behind the shield, the shield taking what comes.
  templar: {
    label: 'Sword and heater', weapon: 'armingSword', shield: 'heater', fallback: 'mix',
    cadence: { work: 1.05, move: 0.85, burst: 0.55, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.07, width: 1.15, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.62, -0.12], dir: [1, 0.3, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { gladiusCut: 0.45, gladiusThrust: 0.4, forehand: 0.15 },
    combos: { 'gladiusCut gladiusThrust': 0.5, 'gladiusThrust gladiusCut': 0.5 },
    comboChance: 0.35,
    tempo: 1.2,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.64,
    headMovement: 0.06,
    plans: { counter: 1.1, pressure: 1.1, outboxer: 0.8, brawler: 0.4 },
    pressure: 0.15,
  },
  swordShield: {
    label: 'Sword and shield', weapon: 'dao', shield: 'roundShield', fallback: 'mix',
    cadence: { work: 1.1, move: 0.9, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.07, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.6, -0.14], dir: [1, 0.2, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusThrust: 0.5, gladiusCut: 0.4, forehand: 0.1 },
    combos: { 'gladiusCut gladiusThrust': 0.5, 'gladiusThrust gladiusCut': 0.5 },
    comboChance: 0.35,
    tempo: 1.35,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.62,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.2,
  },
  // The espada alone (a hidalgo): thrust first, as the Spanish school taught.
  espada: {
    label: 'Espada', weapon: 'espada', fallback: 'mix',
    cadence: { work: 1.2, move: 0.8, burst: 0.6, mobility: 0.5 },
    stance: { blade: 0.55, crouch: 0.04, width: 1.1, lean: 0.08, guardHeight: 0 },
    weaponGuard: { hand: [0.16, 0.66, -0.08], dir: [1, 0.18, 0.05] },
    idle: { bounce: 0.3, sway: 0.5, rock: 0.3 },
    attacks: { gladiusThrust: 0.6, gladiusCut: 0.3, forehand: 0.1 },
    combos: { 'gladiusThrust gladiusCut': 0.5, 'gladiusCut gladiusThrust': 0.5 },
    comboChance: 0.4,
    tempo: 1.1,
    defences: { weaponBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.68,
    headMovement: 0.1,
    plans: { counter: 1.3, pressure: 1, outboxer: 1, brawler: 0.4 },
    pressure: 0.15,
  },
  // Sword and buckler, the rodeleros': the espada with the rodela on the left arm.
  espadaRodela: {
    label: 'Espada y rodela', weapon: 'espada', shield: 'rodela', fallback: 'mix',
    cadence: { work: 1.1, move: 0.9, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.6, -0.14], dir: [1, 0.2, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusThrust: 0.6, gladiusCut: 0.4 },
    tempo: 1.35,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.62,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.25,
  },
  // The macuahuitl and chimalli: big cuts round the shield, taken at a rush.
  macuahuitl: {
    label: 'Macuahuitl', weapon: 'macuahuitl', shield: 'chimalli', fallback: 'mix',
    cadence: { work: 1.3, move: 0.7, burst: 0.75, mobility: 0.55 },
    stance: { blade: 0.4, crouch: 0.07, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.06, 0.7, -0.16], dir: [0.6, 0.75, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.35, sway: 0.6, rock: 0.3 },
    attacks: { gladiusCut: 0.55, forehand: 0.3, gladiusThrust: 0.15, rush: 0.05 },
    combos: { 'gladiusCut forehand': 0.6, 'forehand gladiusCut': 0.4 },
    comboChance: 0.5,
    tempo: 1.1,
    defences: { shieldBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.55,
    headMovement: 0.15,
    plans: { pressure: 1.6, brawler: 1, counter: 0.6, outboxer: 0.4 },
    pressure: 0.35,
  },
  // The tepoztopilli, fought as a spear that also cuts.
  tepoztopilli: {
    label: 'Tepoztopilli', weapon: 'tepoztopilli', fallback: 'mix',
    cadence: { work: 1.3, move: 0.7, burst: 0.7, mobility: 0.5 },
    stance: { blade: 0.6, crouch: 0.06, width: 1.3, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.62, -0.08], dir: [1, 0.12, 0] },
    idle: { bounce: 0.2, sway: 0.5, rock: 0.3 },
    attacks: { spearThrust: 0.4, spearJab: 0.3, naginataSweep: 0.3 },
    tempo: 1.1,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.6,
    headMovement: 0.05,
    plans: { outboxer: 1.5, counter: 1, pressure: 0.6, brawler: 0.3 },
    pressure: 0.05,
  },
  // The rapier: side-on, the sword arm out long in front, lunges (thrusts
  // with the legs behind them) and the occasional cut; parries with the blade.
  rapier: {
    label: 'Rapier', weapon: 'rapier', fallback: 'mix',
    cadence: { work: 1.3, move: 1.1, burst: 0.7, mobility: 0.8 },
    stance: { blade: 0.85, crouch: 0.06, width: 1.25, lean: 0.04, guardHeight: 0 },
    weaponGuard: { hand: [0.3, 0.68, -0.12], dir: [1, 0.08, 0.02] },
    idle: { bounce: 0.35, sway: 0.4, rock: 0.25 },
    attacks: { swordLunge: 0.4, quickThrust: 0.35, spearHigh: 0.15, gladiusCut: 0.1 },
    combos: { 'quickThrust swordLunge': 0.5, 'quickThrust quickThrust': 0.3, 'gladiusCut quickThrust': 0.2 },
    comboChance: 0.45,
    tempo: 0.8,
    defences: { weaponBlock: 0.7, stepBack: 0.3 },
    defendChance: 0.72,
    headMovement: 0.1,
    plans: { counter: 1.5, outboxer: 1.2, pressure: 0.6, brawler: 0.2 },
    pressure: 0.05,
  },
  // The revolver (the Adams of 1851): fired side-on, one-handed, the arm
  // straight out, double action: a shot as fast as the sights come back on;
  // five, then the long reload with room to make it.
  revolver: {
    label: 'Revolver', weapon: 'adams', fallback: 'mix', oneHandAim: true,
    ranged: { flee: 2.4, rest: 0.8, runFor: 1.5, standFor: 1.6, close: 1.2, shotSeconds: 0.35, headShare: 0.25, between: [0.45, 0.35], reloadSafe: 6 },
    cadence: { work: 1.2, move: 0.6, burst: 0.5, mobility: 0.4 },
    stance: { blade: 0.95, crouch: 0, width: 1.0, lean: 0, guardHeight: -0.02 },
    weaponGuard: { hand: [0.12, 0.55, -0.1], dir: [0.5, -0.85, 0] },
    idle: { bounce: 0.05, sway: 0.2, rock: 0.1 },
    attacks: { shoot: 1 },
    tempo: 1,
    defences: { stepBack: 0.6, guard: 0.4 },
    defendChance: 0.35,
    headMovement: 0.05,
    plans: { outboxer: 2, counter: 1, pressure: 0.2, brawler: 0.1 },
    pressure: 0,
  },
  // Jeet kune do (Hong Kong and California, the 1960s): only what worked kept. The strong side forward, light on the
  // balls of the feet (a boxer's bounce, a fencer's distance), the straight lead and the stop hit meeting a man as he
  // comes in (`counter`), Wing Chun's chain punches and its slapping parry (pak sao: `parry`), kicks from the lead leg.
  jeetKuneDo: {
    art: 'artRoundhouse',
    label: 'Jeet kune do',
    ratedAs: 'kickboxing',
    cadence: { work: 1.4, move: 1.2, burst: 0.7, mobility: 0.75 },
    stance: { blade: 0.6, crouch: 0.04, width: 0.9, lean: 0.08, guardHeight: 0 },
    idle: { bounce: 1.1, sway: 0.6, rock: 0.3 },
    attacks: { straightLead: 0.28, fingerJab: 0.06, cross: 0.12, hook: 0.08, uppercut: 0.04, sideKick: 0.14, stopKick: 0.1, roundhouse: 0.1, rush: 0.006 },
    combos: { 'straightLead cross straightLead cross': 0.25, 'stopKick straightLead': 0.2, 'fingerJab cross hook': 0.15, 'straightLead sideKick': 0.2, 'straightLead straightLead cross': 0.2 },
    comboChance: 0.55,
    tempo: 1.5,
    defences: { parry: 0.3, slip: 0.25, stepBack: 0.25, leanBack: 0.1, guard: 0.1 },
    defendChance: 0.85,
    headMovement: 0.7,
    counter: 0.6,
    plans: { counter: 1.8, outboxer: 1.4, pressure: 0.8, brawler: 0.3 },
    pressure: 0.15,
  },
  // Tai chi: rooted, low, the hands soft before the body; it meets nearly
  // every attack (a parry turns it, a step takes the body off its line) and
  // answers with palms and pushes that carry little harm.
  taichi: {
    art: 'artOverhand',
    label: 'Tai chi',
    cadence: { work: 0.6, move: 1.2, burst: 0.3, mobility: 0.35 },
    stance: { blade: 0.5, crouch: 0.12, width: 1.35, lean: 0.02, guardHeight: -0.06 },
    idle: { bounce: 0.05, sway: 0.9, rock: 0.6 },
    attacks: { palm: 0.4, taichiPush: 0.4, teep: 0.2 },
    combos: { 'palm taichiPush': 0.6, 'palm palm': 0.4 },
    comboChance: 0.35,
    tempo: 1.4,
    defences: { parry: 0.6, slip: 0.2, stepBack: 0.2 },
    defendChance: 0.92,
    headMovement: 0.35,
    plans: { counter: 2.2, outboxer: 0.8, pressure: 0.2, brawler: 0.1 },
    pressure: 0,
    counter: 0.6,
  },
  // Taekwondo: bouncing, side-on; kick after kick, turning and
  // spinning ones among them, from out of range. Every big kick leaves him
  // open, and he defends little.
  // The stance is the sparring guard (gyeorugi junbi seogi) of the Kukkiwon's textbook, and taekkyeon's before it: turned almost
  // fully side-on (`blade`) so the lead hip and leg are already turned for the round kick, the feet a little wider than the
  // shoulders, the weight a little back on the rear leg (`weight`: the lead foot light, free to lift and kick without a shift
  // first, as the back stance, dwit kubi, and the tiger stance, beom seogi, carry it), upright, the knees soft. The fists up
  // (`guard`): the lead one out at the height of the chin, the rear one tucked at the chin. He rides it on the balls of his
  // feet, a quick, light rhythm in place (`idle.hz`, about 2 a second: taekkyeon's pumbalgi and gumsil, the knees springing,
  // the stepping that never stops). His kicks are chambered (`kick.chamber`: the knee folded up and turned to the mark before
  // the leg snaps out, so he can still change the kick) and while a leg is up the guard draws in tight about the head (`tuck`).
  taekwondo: {
    art: 'artRoundhouse',
    label: 'Taekwondo',
    cadence: { work: 1.3, move: 0.8, burst: 0.7, mobility: 0.7 },
    stance: { blade: 0.85, crouch: 0.025, width: 1.12, lean: 0.01, guardHeight: 0, weight: -0.1, guard: { lead: [0.26, -0.14, 0.04], rear: [0.08, -0.13, -0.04] } },
    idle: { bounce: 1.5, sway: 0.5, rock: 0.3, hz: 2.2 },
    kick: { chamber: 0.85, tuck: true },
    attacks: { roundhouse: 0.38, spinKick: 0.22, teep: 0.2, jab: 0.12, cross: 0.08 },
    combos: { 'roundhouse spinKick': 0.4, 'teep roundhouse': 0.35, 'roundhouse roundhouse': 0.25 },
    comboChance: 0.45,
    tempo: 0.8,
    defences: { stepBack: 0.55, leanBack: 0.25, guard: 0.2 },
    defendChance: 0.24,
    headMovement: 0.1,
    plans: { pressure: 1.4, outboxer: 1.2, brawler: 0.6, counter: 0.3 },
    pressure: 0.3,
  },
  // Judo: in close for the grip (collar and sleeve: the clinch) and, holding, the throw over the shoulder (`shoulderThrow`: the
  // physics of it is WORLD.shoulderThrow, his legs against the man's weight); the odd push or jab to get in.
  judo: {
    art: 'artOverhand',
    label: 'Judo',
    cadence: { work: 1.3, move: 0.6, burst: 0.7, mobility: 0.5 },
    stance: { blade: 0.2, crouch: 0.05, width: 1.25, lean: 0.12, guardHeight: -0.12 },
    idle: { bounce: 0.3, sway: 0.7, rock: 0.4 },
    attacks: { clinch: 0.7, jab: 0.1, oshi: 0.1, rush: 0.1 },
    combos: { 'jab clinch': 0.6, 'oshi clinch': 0.4 },
    comboChance: 0.4,
    tempo: 0.9,
    defences: { guard: 0.4, stepBack: 0.35, parry: 0.25 },
    defendChance: 0.4,
    headMovement: 0.1,
    plans: { pressure: 1.8, brawler: 0.8, outboxer: 0.4, counter: 0.6 },
    pressure: 0.5,
    shoulderThrow: { after: 0.35, rate: 2 },
    // Grappling (physics/grappling.js grapplingOf): the Kodokan's: the grips, the throw, the hold-down.
    grappling: 1,
  },
  // The staff: quick strikes from either end and thrusts from both, the
  // hands sliding; always moving.
  staff: {
    label: 'Staff', weapon: 'staff', fallback: 'mix',
    cadence: { work: 1.3, move: 0.8, burst: 0.75, mobility: 0.6 },
    stance: { blade: 0.45, crouch: 0.07, width: 1.25, lean: 0.06, guardHeight: 0 },
    // (Held at the middle grip between blows, `lead` m out ahead of the main hand: the hands either side of its middle, the
    // middle between them to block with: physics/polegrip.js.)
    weaponGuard: { hand: [0.1, 0.58, -0.06], dir: [1, 0.3, 0.05], lead: 1.15 },
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { staffChop: 0.2, staffRise: 0.15, staffThrust: 0.15, spearJab: 0.1, staffSmash: 0.12, staffWheel: 0.1, staffSweep: 0.08, staffBeat: 0.1, knee: 0.05 },
    // (The knee driven up with the staff held across in both hands when he is in close, as a short-staff fighter does.)
    // Runs from one end to the other (the turn brings the other end round: physics/polegrip.js), and the beat's openings.
    combos: { 'staffChop staffRise': 0.3, 'staffRise staffChop staffThrust': 0.2, 'staffBeat staffThrust': 0.35, 'staffBeat staffChop': 0.25, 'spearJab staffChop staffRise': 0.2, 'staffSweep staffSmash': 0.2 },
    comboChance: 0.6,
    tempo: 0.85,
    defences: { weaponBlock: 0.7, stepBack: 0.3 },
    defendChance: 0.72,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1.1, outboxer: 1, brawler: 0.4 },
    pressure: 0.2,
  },
  // The kanabo: big, slow swings from high and from the side; no thrusts.
  kanabo: {
    label: 'Kanabo', weapon: 'kanabo',
    cadence: { work: 0.9, move: 1, burst: 0.4, mobility: 0.4 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.3, lean: 0.08, guardHeight: 0 },
    weaponGuard: { hand: [0.14, 0.64, -0.06], dir: [0.4, 0.9, 0] },
    idle: { bounce: 0.1, sway: 0.4, rock: 0.4 },
    attacks: { hammerOverhead: 0.55, hammerSide: 0.45 },
    combos: { 'hammerSide hammerOverhead': 0.6, 'hammerOverhead hammerSide': 0.4 },
    comboChance: 0.35,
    tempo: 1.3,
    defences: { weaponBlock: 0.5, stepBack: 0.5 },
    defendChance: 0.5,
    headMovement: 0.05,
    plans: { pressure: 1.4, brawler: 1, outboxer: 0.6, counter: 0.6 },
    pressure: 0.25,
  },
  // A one-handed mace with a shield: the wolf-tooth mace and iron buckler (the
  // Iron Pagoda's until he took up the heavy spear, STYLES.jinLance: kept out
  // of the pickers, `hidden`, with no character of its own, but built to order,
  // `custom`); the Mongol and Ottoman heavy man's flanged mace and kalkan.
  langyaShield: {
    label: 'Wolf-tooth mace and buckler', hidden: true, custom: true, weapon: 'langya', shield: 'buckler', fallback: 'mix',
    cadence: { work: 1, move: 0.8, burst: 0.5, mobility: 0.35 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.2, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.66, -0.12], dir: [0.5, 0.85, 0] },
    shieldGuard: [0.32, 0.74, 0.05],
    idle: { bounce: 0.2, sway: 0.5, rock: 0.3 },
    attacks: { maceOverhead: 0.55, maceSide: 0.45 },
    combos: { 'maceSide maceOverhead': 0.6, 'maceOverhead maceSide': 0.4 },
    comboChance: 0.35,
    tempo: 1.3,
    // A parry shield: held out to meet the blow.
    defences: { shieldBlock: 0.75, stepBack: 0.25 },
    defendChance: 0.66,
    headMovement: 0.05,
    plans: { pressure: 1.4, brawler: 1, counter: 0.8, outboxer: 0.5 },
    pressure: 0.3,
  },
  maceShield: {
    label: 'Mace and shield', weapon: 'flangedMace', shield: 'kalkan', fallback: 'mix',
    cadence: { work: 1, move: 0.85, burst: 0.5, mobility: 0.4 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.66, -0.12], dir: [0.5, 0.85, 0] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { maceOverhead: 0.55, maceSide: 0.45 },
    combos: { 'maceSide maceOverhead': 0.6, 'maceOverhead maceSide': 0.4 },
    comboChance: 0.35,
    tempo: 1.3,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.62,
    headMovement: 0.08,
    plans: { pressure: 1.3, brawler: 1, counter: 0.8, outboxer: 0.6 },
    pressure: 0.25,
  },
  // The sabre alone (the steppe horseman, the Ottoman sipahi on foot), with
  // a kalkan, and the Janissary's yatagan: cut-and-thrust like the dao.
  saber: {
    label: 'Sabre', hidden: true, weapon: 'saber', fallback: 'mix',
    cadence: { work: 1.2, move: 0.85, burst: 0.6, mobility: 0.5 },
    stance: { blade: 0.45, crouch: 0.05, width: 1.1, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [0.12, 0.62, -0.1], dir: [1, 0.3, 0.05] },
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusCut: 0.6, gladiusThrust: 0.3, forehand: 0.1 },
    combos: { 'gladiusCut gladiusCut': 0.5, 'gladiusCut gladiusThrust': 0.5 },
    comboChance: 0.4,
    tempo: 1.2,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.62,
    headMovement: 0.1,
    plans: { pressure: 1.1, counter: 1.1, outboxer: 0.9, brawler: 0.5 },
    pressure: 0.15,
  },
  saberShield: {
    label: 'Sabre and kalkan', weapon: 'saber', shield: 'kalkan', fallback: 'mix',
    cadence: { work: 1.1, move: 0.9, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.07, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.6, -0.14], dir: [1, 0.2, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusCut: 0.6, gladiusThrust: 0.3, forehand: 0.1 },
    combos: { 'gladiusCut gladiusThrust': 0.5, 'gladiusThrust gladiusCut': 0.5 },
    comboChance: 0.35,
    tempo: 1.3,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.62,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.25,
  },
  // Saladin on foot: the straight sayf and the round turs, a horseman's way
  // with them (long cuts swung from the shoulder, the point when an opening
  // shows), patient behind the shield and quick to answer.
  saladin: {
    label: 'Sayf and turs', weapon: 'sayf', shield: 'turs', fallback: 'mix',
    cadence: { work: 1.05, move: 0.9, burst: 0.55, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.07, width: 1.15, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.62, -0.12], dir: [1, 0.3, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { gladiusCut: 0.55, gladiusThrust: 0.3, forehand: 0.15 },
    combos: { 'gladiusCut gladiusThrust': 0.5, 'gladiusCut gladiusCut': 0.5 },
    comboChance: 0.35,
    tempo: 1.25,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.64,
    headMovement: 0.08,
    plans: { counter: 1.3, pressure: 1, outboxer: 0.9, brawler: 0.4 },
    pressure: 0.15,
  },
  yatagan: {
    label: 'Yatagan', weapon: 'yatagan', fallback: 'mix',
    cadence: { work: 1.3, move: 0.8, burst: 0.7, mobility: 0.5 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.1, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.12, 0.6, -0.1], dir: [1, 0.25, 0.05] },
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusCut: 0.5, gladiusThrust: 0.4, forehand: 0.1 },
    combos: { 'gladiusCut gladiusThrust': 0.6, 'gladiusThrust gladiusCut': 0.4 },
    comboChance: 0.45,
    tempo: 1.15,
    defences: { weaponBlock: 0.55, stepBack: 0.45 },
    defendChance: 0.62,
    headMovement: 0.12,
    plans: { pressure: 1.2, counter: 1, outboxer: 0.7, brawler: 0.6 },
    pressure: 0.2,
  },
  // The three-eyed gun: three barrels fired one after another as he
  // closes; empty, he swings it as a club (`emptyStyle`).
  threeEyed: {
    label: 'Three-eyed gun', weapon: 'threeEyed', fallback: 'mix', emptyStyle: 'threeEyedClub',
    ranged: { flee: 2.2, rest: 0.8, runFor: 1, standFor: 1.2, close: 1.4, shotSeconds: 0.5, headShare: 0.1, between: [0.45, 0.15], move: 'fireVolley', reloadSafe: Infinity },
    cadence: { work: 1.2, move: 0.7, burst: 0.5, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.07, width: 1.2, lean: 0.06, guardHeight: -0.02 },
    weaponGuard: { hand: [0.14, 0.6, -0.1], dir: [0.8, 0.6, 0.12] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.2 },
    attacks: { fireVolley: 1 },
    tempo: 1,
    defences: { stepBack: 0.6, guard: 0.4 },
    defendChance: 0.45,
    headMovement: 0.1,
    plans: { outboxer: 1.5, counter: 1, pressure: 0.4, brawler: 0.3 },
    pressure: 0,
  },
  // The emptied three-eyed gun as a club (hidden: reached only by firing it out).
  threeEyedClub: {
    label: 'Three-eyed gun (club)', hidden: true, weapon: 'threeEyed', fallback: 'mix',
    cadence: { work: 1, move: 0.9, burst: 0.45, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.25, lean: 0.08, guardHeight: 0 },
    weaponGuard: { hand: [0.14, 0.64, -0.06], dir: [0.4, 0.9, 0] },
    idle: { bounce: 0.1, sway: 0.4, rock: 0.4 },
    attacks: { hammerOverhead: 0.55, hammerSide: 0.45 },
    combos: { 'hammerSide hammerOverhead': 0.6 },
    comboChance: 0.35,
    tempo: 1.2,
    defences: { weaponBlock: 0.5, stepBack: 0.5 },
    defendChance: 0.5,
    headMovement: 0.05,
    plans: { pressure: 1.3, brawler: 1, outboxer: 0.6, counter: 0.6 },
    pressure: 0.25,
  },
  // The guandao, fought as the naginata: great sweeping cuts from far off.
  guandao: {
    label: 'Guandao', weapon: 'guandao',
    cadence: { work: 1.1, move: 0.85, burst: 0.6, mobility: 0.55 },
    stance: { blade: 0.42, crouch: 0.06, width: 1.28, lean: 0.05, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.55, -0.06], dir: [1, 0.5, 0] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
    attacks: { naginataSweep: 0.4, naginataCut: 0.3, naginataRising: 0.1, naginataThrust: 0.2 },
    combos: { 'naginataSweep naginataCut': 0.45, 'naginataThrust naginataSweep': 0.3, 'naginataRising naginataCut': 0.25 },
    comboChance: 0.45,
    tempo: 1.2,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.7,
    headMovement: 0.05,
    plans: { outboxer: 1.4, counter: 1.1, pressure: 0.8, brawler: 0.4 },
    pressure: 0.05,
    rangeInside: 0.2,
  },
  // The zhanmadao (Koxinga's iron men's), fought as the guandao: great sweeping cuts at men and horses' legs from far off.
  zhanmadao: {
    label: 'Zhanmadao', weapon: 'zhanmadao',
    cadence: { work: 1.1, move: 0.85, burst: 0.6, mobility: 0.55 },
    stance: { blade: 0.42, crouch: 0.06, width: 1.28, lean: 0.05, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.55, -0.06], dir: [1, 0.5, 0] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
    attacks: { naginataSweep: 0.4, naginataCut: 0.3, naginataRising: 0.1, naginataThrust: 0.2 },
    combos: { 'naginataSweep naginataCut': 0.45, 'naginataThrust naginataSweep': 0.3, 'naginataRising naginataCut': 0.25 },
    comboChance: 0.45,
    tempo: 1.2,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.7,
    headMovement: 0.05,
    plans: { outboxer: 1.4, counter: 1.1, pressure: 0.8, brawler: 0.4 },
    pressure: 0.05,
    rangeInside: 0.2,
  },
  // The jian as a soldier fights it (a Han crossbowman's sidearm, named by
  // this style in his kit): thrust and cut, the blade to parry.
  // (His stance the jian's, plainer than the swordsman's of the forms: see JIAN_STANCE.)
  jian: {
    label: 'Jian', hidden: true, weapon: 'jian', fallback: 'mix',
    cadence: { work: 1.2, move: 0.85, burst: 0.6, mobility: 0.55 },
    stance: { blade: 0.55, crouch: 0.05, width: 1.12, lean: 0.08, guardHeight: 0, weight: -0.15, lunge: { weight: 0.4, crouch: 0.08, lean: 0.1 } },
    weaponGuard: { hand: [0.19, 0.66, -0.08], dir: [1, 0.2, 0.05] },
    offGuard: JIAN_STANCE.offGuard,
    idle: { bounce: 0.3, sway: 0.5, rock: 0.3 },
    attacks: { gladiusThrust: 0.55, gladiusCut: 0.35, forehand: 0.1 },
    combos: { 'gladiusThrust gladiusCut': 0.5, 'gladiusCut gladiusThrust': 0.5 },
    comboChance: 0.4,
    tempo: 1.15,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.66,
    headMovement: 0.1,
    plans: { counter: 1.3, pressure: 1, outboxer: 1, brawler: 0.4 },
    pressure: 0.15,
  },
  // The wuxia swordsman of the tales (Pei Min, the Tang Sword Saint): no
  // armour, very quick;
  // the jian's thrust and flicking cuts in quick runs, slipping and
  // stepping away rather than blocking, always moving.
  wuxia: {
    label: 'Wuxia', weapon: 'jian', fallback: 'mix',
    cadence: { work: 1.4, move: 1.05, burst: 0.8, mobility: 0.8 },
    stance: JIAN_STANCE.stance,
    weaponGuard: JIAN_STANCE.weaponGuard,
    offGuard: JIAN_STANCE.offGuard,
    idle: { bounce: 0.4, sway: 0.6, rock: 0.35 },
    attacks: { flickCut: 0.32, swordLunge: 0.22, quickThrust: 0.22, gladiusCut: 0.16, forehand: 0.08 },
    combos: { 'flickCut quickThrust': 0.3, 'flickCut flickCut swordLunge': 0.3, 'quickThrust flickCut': 0.2, 'forehand swordLunge': 0.2 },
    comboChance: 0.5,
    // Short rests between runs (tempo scales the rest after a blow).
    tempo: 0.7,
    defences: { weaponBlock: 0.55, stepBack: 0.4, slip: 0.05 },
    defendChance: 0.78,
    headMovement: 0.15,
    plans: { counter: 1.4, outboxer: 1.1, pressure: 1, brawler: 0.3 },
    pressure: 0.18,
  },

  // The ōdachi: great two-handed cuts, the sweep across to keep men off,
  // from further out than a katana; slow to come back, so he keeps his range.
  odachi: {
    label: 'Ōdachi', weapon: 'odachi', fallback: 'mix',
    cadence: { work: 1.05, move: 0.85, burst: 0.55, mobility: 0.5 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.25, lean: 0.06, guardHeight: 0 },
    // Hassō no kamae, as the great sword is shown carried: the right hand at
    // the tsuba by the right shoulder, the left low on the long tsuka at the
    // pommel before the chest, the blade standing up and back over the right
    // shoulder — the downward cuts (shomen, kesagiri) start from just above it.
    weaponGuard: { hand: [0.07, 0.8, -0.13], dir: [-0.55, 0.72, -0.42] },
    idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
    attacks: { shomen: 0.3, kesagiri: 0.3, yokogiri: 0.25, kiriage: 0.1, tsuki: 0.05 },
    combos: { 'kesagiri gyakuKesa': 0.4, 'yokogiri shomen': 0.35, 'shomen yokogiri': 0.25 },
    comboChance: 0.35,
    // Long rests: the great blade is slow to bring back.
    tempo: 1.35,
    defences: { weaponBlock: 0.5, stepBack: 0.5 },
    defendChance: 0.66,
    headMovement: 0.05,
    plans: { outboxer: 1.4, counter: 1.1, pressure: 0.8, brawler: 0.3 },
    pressure: 0.1,
    rangeInside: 0.15,
  },
  // A thug with a baseball bat: wild two-handed swings, the side swing most,
  // little defence beyond getting out of the way.
  bat: {
    label: 'Baseball bat', weapon: 'bat', fallback: 'street',
    cadence: { work: 1.1, move: 0.9, burst: 0.6, mobility: 0.5 },
    stance: { blade: 0.5, crouch: 0.05, width: 1.15, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [0.06, 0.74, -0.16], dir: [0.2, 0.95, -0.2] },
    idle: { bounce: 0.3, sway: 0.6, rock: 0.4 },
    attacks: { batSide: 0.6, batOverhead: 0.4 },
    combos: { 'batSide batOverhead': 0.5, 'batSide batSide': 0.5 },
    comboChance: 0.35,
    tempo: 1.2,
    defences: { stepBack: 0.6, guard: 0.4 },
    defendChance: 0.4,
    headMovement: 0.1,
    plans: { brawler: 1.5, pressure: 1.3, counter: 0.5, outboxer: 0.3 },
    pressure: 0.35,
  },
  // A riot officer: the baton behind the clear shield, the shield pushed
  // into a man, the baton over and round it.
  riot: {
    label: 'Riot shield and baton', weapon: 'baton', shield: 'riotShield', fallback: 'mix',
    cadence: { work: 1, move: 0.85, burst: 0.5, mobility: 0.4 },
    stance: { blade: 0.4, crouch: 0.08, width: 1.2, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.06, 0.72, -0.18], dir: [0.3, 0.9, -0.1] },
    shieldGuard: [0.34, 0.55, 0.08],
    idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
    attacks: { overhand: 0.45, forehand: 0.3, shieldBash: 0.25 },
    tempo: 1.2,
    defences: { shieldBlock: 0.8, stepBack: 0.2 },
    defendChance: 0.72,
    headMovement: 0.05,
    plans: { pressure: 1.4, counter: 1, brawler: 0.7, outboxer: 0.4 },
    pressure: 0.3,
  },
  // A legionary: the scutum held square, the gladius stabbing out past its
  // edge, the boss punched into a man (Vegetius: the point, not the edge).
  legionary: {
    label: 'Legionary', weapon: 'gladius', shield: 'scutum', fallback: 'mix',
    cadence: { work: 1.1, move: 0.85, burst: 0.55, mobility: 0.4 },
    stance: { blade: 0.38, crouch: 0.12, width: 1.22, lean: 0.16, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.62, -0.2], dir: [1, 0.08, 0.05] },
    shieldGuard: [0.34, 0.52, 0.1],
    idle: { bounce: 0.15, sway: 0.4, rock: 0.25 },
    attacks: { gladiusThrust: 0.65, gladiusCut: 0.1, shieldBash: 0.25 },
    combos: { 'shieldBash gladiusThrust': 0.6, 'gladiusThrust gladiusThrust': 0.4 },
    comboChance: 0.4,
    tempo: 1.2,
    defences: { shieldBlock: 0.8, stepBack: 0.2 },
    defendChance: 0.72,
    headMovement: 0.05,
    plans: { pressure: 1.4, counter: 1, brawler: 0.6, outboxer: 0.3 },
    pressure: 0.3,
  },
  // A centurion: the legionary's way, forward, first into the line.
  centurion: {
    label: 'Centurion', weapon: 'gladius', shield: 'scutum', fallback: 'mix',
    cadence: { work: 1.2, move: 0.9, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.4, crouch: 0.1, width: 1.2, lean: 0.16, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.62, -0.2], dir: [1, 0.08, 0.05] },
    shieldGuard: [0.34, 0.52, 0.1],
    idle: { bounce: 0.2, sway: 0.45, rock: 0.3 },
    attacks: { gladiusThrust: 0.55, gladiusCut: 0.2, shieldBash: 0.25 },
    combos: { 'shieldBash gladiusThrust': 0.55, 'gladiusThrust gladiusCut': 0.45 },
    comboChance: 0.45,
    tempo: 1.25,
    defences: { shieldBlock: 0.75, stepBack: 0.25 },
    defendChance: 0.74,
    headMovement: 0.05,
    plans: { pressure: 1.6, counter: 1, brawler: 0.7, outboxer: 0.3 },
    pressure: 0.4,
  },
  // Guan Yu with the Green Dragon Crescent Blade: the guandao's sweeps from
  // far off, more forward than Liu Ting's, the cut that ends it (Yan Liang
  // at Baima) sought, not waited for.
  guanYu: {
    label: 'Guan Yu', weapon: 'qinglong', fallback: 'mix',
    cadence: { work: 1.15, move: 0.85, burst: 0.65, mobility: 0.55 },
    stance: { blade: 0.42, crouch: 0.06, width: 1.3, lean: 0.07, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.55, -0.06], dir: [1, 0.5, 0] },
    idle: { bounce: 0.12, sway: 0.35, rock: 0.25 },
    attacks: { naginataSweep: 0.4, naginataCut: 0.35, naginataRising: 0.1, naginataThrust: 0.15 },
    combos: { 'naginataSweep naginataCut': 0.5, 'naginataThrust naginataSweep': 0.25, 'naginataRising naginataCut': 0.25 },
    comboChance: 0.5,
    tempo: 1.15,
    defences: { weaponBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.72,
    headMovement: 0.05,
    plans: { pressure: 1.2, outboxer: 1.2, counter: 1, brawler: 0.4 },
    pressure: 0.15,
    rangeInside: 0.2,
  },
  // Joan of Arc: the arming sword in one hand, in full plate, no shield (a
  // harnessed man of the 1420s carried none). She was no trained swordsman
  // and said she carried her standard so as to kill no one: plain cuts and
  // thrusts, the blade to parry, more readiness to step off than to trade.
  joan: {
    label: 'Joan of Arc', weapon: 'armingSword', fallback: 'mix',
    cadence: { work: 1.05, move: 0.85, burst: 0.55, mobility: 0.5 },
    stance: { blade: 0.5, crouch: 0.05, width: 1.12, lean: 0.08, guardHeight: 0 },
    weaponGuard: { hand: [0.15, 0.64, -0.08], dir: [1, 0.3, 0.04] },
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { gladiusCut: 0.45, gladiusThrust: 0.45, forehand: 0.1 },
    combos: { 'gladiusCut gladiusThrust': 0.55, 'gladiusThrust gladiusCut': 0.45 },
    comboChance: 0.35,
    tempo: 1.15,
    defences: { weaponBlock: 0.55, stepBack: 0.45 },
    defendChance: 0.64,
    headMovement: 0.08,
    plans: { counter: 1.2, outboxer: 1, pressure: 0.9, brawler: 0.3 },
    pressure: 0.12,
  },
  // Sidearms, fought with alone once the main weapon is gone (hidden: not chosen).
  dagger: {
    label: 'Dagger', hidden: true, weapon: 'dagger', fallback: 'mix',
    cadence: { work: 1.6, move: 0.5, burst: 0.9, mobility: 0.6 },
    stance: { blade: 0.35, crouch: 0.05, width: 1.05, lean: 0.14, guardHeight: -0.02 },
    weaponGuard: { hand: [0.2, 0.6, -0.09], dir: [1, 0.25, 0.1] },
    idle: { bounce: 0.5, sway: 1, rock: 0.4 },
    attacks: { stab: 0.4, upStab: 0.25, highStab: 0.15, jab: 0.1, hook: 0.1 },
    combos: { 'stab stab': 0.4, 'jab stab': 0.3, 'stab upStab': 0.3 },
    comboChance: 0.55,
    tempo: 0.8,
    defences: { stepBack: 0.35, guard: 0.35, parry: 0.3 },
    defendChance: 0.45,
    headMovement: 0.3,
    plans: { pressure: 2, brawler: 1.4, outboxer: 0.3, counter: 0.4 },
    pressure: 0.5,
  },
  shortSword: {
    label: 'Short sword', hidden: true, weapon: 'shortSword', fallback: 'mix',
    cadence: { work: 1.2, move: 0.8, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.05, width: 1.1, lean: 0.1, guardHeight: 0 },
    weaponGuard: { hand: [0.12, 0.6, -0.1], dir: [1, 0.25, 0.05] },
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusThrust: 0.5, gladiusCut: 0.5 },
    combos: { 'gladiusCut gladiusThrust': 0.6, 'gladiusThrust gladiusCut': 0.4 },
    comboChance: 0.4,
    tempo: 1.2,
    defences: { weaponBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.65,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.2,
  },
  // Bearing the standard: held high, the pole only to keep a man off; a
  // step back sooner than a trade. One style per standard (its weapon).
  ...Object.fromEntries(['banner', 'lingQi', 'sancak', 'tug', 'nobori', 'pamitl', 'vexillum'].map((kind) => [kind, {
    label: 'Standard', hidden: true, weapon: kind,
    cadence: { work: 0.6, move: 0.8, burst: 0.3, mobility: 0.5 },
    stance: { blade: 0.4, crouch: 0.04, width: 1.15, lean: 0, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.7, -0.04], dir: [0.35, 1, 0.05] },
    idle: { bounce: 0.1, sway: 0.4, rock: 0.2 },
    attacks: { staffButt: 0.5, spearJab: 0.5 },
    combos: {},
    comboChance: 0,
    tempo: 0.7,
    defences: { weaponBlock: 0.5, stepBack: 0.5 },
    defendChance: 0.6,
    headMovement: 0.1,
    plans: { counter: 1.2, outboxer: 1.2, pressure: 0.3, brawler: 0.2 },
    pressure: 0.1,
  }])),
  wakizashi: {
    label: 'Wakizashi', hidden: true, weapon: 'wakizashi', fallback: 'mix',
    cadence: { work: 1.3, move: 0.7, burst: 0.7, mobility: 0.55 },
    stance: { blade: 0.3, crouch: 0.05, width: 1.1, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.16, 0.62, -0.06], dir: [0.6, 0.8, 0.05] },
    idle: { bounce: 0.2, sway: 0.4, rock: 0.2 },
    attacks: { gladiusCut: 0.55, gladiusThrust: 0.25, forehand: 0.2 },
    combos: { 'gladiusCut forehand': 0.5, 'forehand gladiusThrust': 0.5 },
    comboChance: 0.45,
    tempo: 1.1,
    defences: { weaponBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.7,
    headMovement: 0.1,
    plans: { counter: 1.3, outboxer: 1, pressure: 0.9, brawler: 0.4 },
    pressure: 0.1,
  },
  // The Qi family's long sabre (WEAPONS changdao) as a matchlock man draws it: two hands, the Japanese cuts Qi took
  // from the raiders (Cheng Zongyou's Danfo fayuan, 1621, after the katana's: the high guard, the downward and diagonal
  // cuts, a thrust); fought as the katana is, a drilled soldier's sidearm, not a duellist's.
  changdao: {
    label: 'Changdao', hidden: true, weapon: 'changdao', fallback: 'mix',
    cadence: { work: 1.2, move: 0.8, burst: 0.65, mobility: 0.5 },
    stance: { blade: 0.15, crouch: 0.05, width: 1.15, lean: 0.04, guardHeight: 0 },
    weaponGuard: { hand: [0.17, 0.6, -0.03], dir: [0.3, 1, 0.05] },
    idle: { bounce: 0.1, sway: 0.3, rock: 0.2 },
    attacks: { shomen: 0.25, kesagiri: 0.3, gyakuKesa: 0.15, yokogiri: 0.15, kiriage: 0.05, tsuki: 0.1 },
    combos: { 'kesagiri gyakuKesa': 0.4, 'shomen tsuki': 0.3, 'yokogiri shomen': 0.3 },
    comboChance: 0.45,
    tempo: 1.1,
    defences: { weaponBlock: 0.7, stepBack: 0.25, guard: 0.05 },
    defendChance: 0.75,
    headMovement: 0.1,
    plans: { counter: 1.3, outboxer: 1.1, pressure: 0.8, brawler: 0.4 },
    pressure: 0.05,
  },
  // The arena's pairings, each kit made to answer another's.
  // Thraex: crouched behind the small parmula, the sica hooking round a
  // shield into the flank and the legs; high greaves guard his own.
  thraex: {
    label: 'Thraex', weapon: 'sica', shield: 'parmula', fallback: 'mix',
    cadence: { work: 1.2, move: 0.9, burst: 0.6, mobility: 0.55 },
    stance: { blade: 0.45, crouch: 0.11, width: 1.25, lean: 0.16, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.6, -0.18], dir: [1, 0.25, 0.3] },
    shieldGuard: [0.32, 0.66, 0.06],
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { sicaHook: 0.5, sicaThrust: 0.38, shieldBash: 0.12 },
    combos: { 'sicaThrust sicaHook': 0.6, 'sicaHook sicaThrust': 0.4 },
    comboChance: 0.4,
    tempo: 1.3,
    defences: { shieldBlock: 0.6, stepBack: 0.4 },
    defendChance: 0.65,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1.1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.25,
  },
  // Murmillo: heavy, behind the great scutum from shoulder to shin, the
  // gladius stabbing out from behind it; patient, giving little ground.
  murmillo: {
    label: 'Murmillo', weapon: 'gladius', shield: 'scutum', fallback: 'mix',
    cadence: { work: 1, move: 1, burst: 0.5, mobility: 0.3 },
    stance: { blade: 0.4, crouch: 0.12, width: 1.25, lean: 0.18, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.64, -0.2], dir: [1, 0.1, 0.05] },
    shieldGuard: [0.34, 0.5, 0.1],
    idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
    attacks: { gladiusThrust: 0.6, gladiusCut: 0.25, shieldBash: 0.15 },
    tempo: 1.4,
    defences: { shieldBlock: 0.8, stepBack: 0.2 },
    defendChance: 0.7,
    headMovement: 0.05,
    plans: { counter: 1.4, pressure: 1, outboxer: 0.6, brawler: 0.4 },
    pressure: 0.2,
  },
  // Secutor: the murmillo's kit and his smooth helmet, made to run the
  // retiarius down: always closing.
  secutor: {
    label: 'Secutor', weapon: 'gladius', shield: 'scutum', fallback: 'mix',
    cadence: { work: 1.1, move: 1, burst: 0.6, mobility: 0.45 },
    stance: { blade: 0.4, crouch: 0.1, width: 1.2, lean: 0.16, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.64, -0.2], dir: [1, 0.1, 0.05] },
    shieldGuard: [0.34, 0.52, 0.1],
    idle: { bounce: 0.2, sway: 0.5, rock: 0.3 },
    attacks: { gladiusThrust: 0.55, gladiusCut: 0.25, shieldBash: 0.2 },
    tempo: 1.25,
    defences: { shieldBlock: 0.75, stepBack: 0.25 },
    defendChance: 0.68,
    headMovement: 0.05,
    plans: { pressure: 1.6, brawler: 0.8, counter: 0.8, outboxer: 0.3 },
    pressure: 0.4,
  },
  // Retiarius: no helmet, light and quick; the net in one hand, the trident
  // in the other, kept at a distance; the net thrown to bind, then the
  // trident in both hands (tridentTwo); the dagger last.
  retiarius: {
    label: 'Retiarius', weapon: 'trident', net: true, fallback: 'dagger',
    cadence: { work: 1.1, move: 0.7, burst: 0.6, mobility: 0.8 },
    stance: { blade: 0.55, crouch: 0.05, width: 1.25, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [-0.02, 0.78, -0.18], dir: [1, -0.05, 0.03], reach: 0 },
    netGuard: [0.18, 0.6, 0.2],
    idle: { bounce: 0.35, sway: 0.6, rock: 0.3 },
    attacks: { spearHigh: 0.5, spearLow: 0.5 },
    tempo: 1.3,
    defences: { stepBack: 0.7, weaponBlock: 0.3 },
    defendChance: 0.72,
    headMovement: 0.15,
    plans: { outboxer: 2, counter: 1.2, pressure: 0.4, brawler: 0.2 },
    pressure: 0.02,
    rangeInside: 0.1,
  },
  tridentTwo: {
    label: 'Trident', hidden: true, weapon: 'trident', fallback: 'dagger',
    cadence: { work: 1.2, move: 0.8, burst: 0.7, mobility: 0.6 },
    stance: { blade: 0.6, crouch: 0.06, width: 1.3, lean: 0.06, guardHeight: 0 },
    weaponGuard: { hand: [0.04, 0.62, -0.08], dir: [1, 0.12, 0] },
    idle: { bounce: 0.25, sway: 0.4, rock: 0.3 },
    attacks: { spearThrust: 0.5, spearJab: 0.5 },
    combos: { 'spearJab spearThrust': 0.5, 'spearJab spearJab spearThrust': 0.3 },
    comboChance: 0.5,
    tempo: 1,
    defences: { weaponBlock: 0.4, stepBack: 0.6 },
    defendChance: 0.72,
    headMovement: 0.1,
    plans: { outboxer: 1.6, counter: 1.2, pressure: 0.6, brawler: 0.2 },
    pressure: 0.05,
    rangeInside: 0.06,
  },
  // Maximus: a legion's swordsman in the arena, no shield: the gladius
  // thrust and cut, a sword-and-dagger fighter's footwork, the blade to parry.
  maximus: {
    label: 'Maximus', weapon: 'gladius', fallback: 'mix',
    cadence: { work: 1.2, move: 0.9, burst: 0.7, mobility: 0.55 },
    stance: { blade: 0.5, crouch: 0.08, width: 1.2, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.12, 0.62, -0.14], dir: [1, 0.25, 0.05] },
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { gladiusThrust: 0.45, gladiusCut: 0.4, forehand: 0.15 },
    combos: { 'gladiusCut gladiusThrust': 0.5, 'forehand gladiusThrust': 0.3, 'gladiusThrust gladiusCut': 0.2 },
    comboChance: 0.5,
    tempo: 1.25,
    defences: { weaponBlock: 0.55, stepBack: 0.3, slip: 0.15 },
    defendChance: 0.74,
    headMovement: 0.15,
    plans: { pressure: 1.3, counter: 1.3, outboxer: 0.8, brawler: 0.4 },
    pressure: 0.3,
  },
  // The whip (a lorarius's): kept at the thong's length, the arm snapping
  // overhead and across so the tip cracks into the man; stepping away
  // rather than letting him close.
  whip: {
    label: 'Whip', weapon: 'whip', fallback: 'mix',
    cadence: { work: 1.2, move: 0.9, burst: 0.6, mobility: 0.6 },
    stance: { blade: 0.55, crouch: 0.04, width: 1.1, lean: 0.04, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.62, -0.16], dir: [0.2, 0.9, -0.25] },
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { overhand: 0.6, forehand: 0.4 },
    combos: { 'overhand forehand': 0.5, 'forehand overhand': 0.5 },
    comboChance: 0.3,
    tempo: 1.1,
    defences: { stepBack: 0.75, guard: 0.25 },
    defendChance: 0.55,
    headMovement: 0.1,
    plans: { outboxer: 2, counter: 0.8, pressure: 0.3, brawler: 0.1 },
    pressure: 0.02,
    rangeInside: 0.5,
  },
  // Commodus as Hercules: the club in one hand, no shield, the lion skin
  // over him. Herodian has him strong and practised (he killed beasts by the
  // hundred, fought gladiators in bouts that were not to the death): heavy
  // overhead and side blows, pressing, little craft in defence.
  commodus: {
    label: 'Commodus', weapon: 'clava', fallback: 'mix',
    cadence: { work: 1, move: 0.85, burst: 0.55, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.18, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.68, -0.14], dir: [0.45, 0.88, 0] },
    idle: { bounce: 0.2, sway: 0.5, rock: 0.35 },
    attacks: { maceOverhead: 0.55, maceSide: 0.35, forehand: 0.1 },
    combos: { 'maceSide maceOverhead': 0.6, 'maceOverhead maceSide': 0.4 },
    comboChance: 0.35,
    tempo: 1.3,
    defences: { weaponBlock: 0.35, stepBack: 0.5, slip: 0.15 },
    defendChance: 0.55,
    headMovement: 0.1,
    plans: { pressure: 1.5, brawler: 1.1, counter: 0.6, outboxer: 0.4 },
    pressure: 0.3,
  },
  // The Inca champi alone, no shield (none were carried into Cajamarca's
  // square): the star-headed mace swung overhead and from the side. A level's
  // (Atahualpa's retinue), with no character of its own in the menus (`hidden`).
  champi: {
    label: 'Champi', hidden: true, weapon: 'champi', fallback: 'mix',
    cadence: { work: 1, move: 0.85, burst: 0.55, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.66, -0.14], dir: [0.45, 0.88, 0] },
    idle: { bounce: 0.2, sway: 0.5, rock: 0.35 },
    attacks: { maceOverhead: 0.55, maceSide: 0.45 },
    combos: { 'maceSide maceOverhead': 0.6, 'maceOverhead maceSide': 0.4 },
    comboChance: 0.35,
    tempo: 1.3,
    defences: { weaponBlock: 0.35, stepBack: 0.5, slip: 0.15 },
    defendChance: 0.5,
    headMovement: 0.1,
    plans: { pressure: 1.3, brawler: 1.1, counter: 0.6, outboxer: 0.4 },
    pressure: 0.25,
  },
  // The English archer's lead maul, drawn from his belt once the bow is let fall (no shield): the heavy mallet swung overhead
  // and from the side at men down in the mud. A kit's sidearm (loadout.js KIT_ARMS.archer), with no character of its own in
  // the menus (`hidden`).
  maul: {
    label: 'Lead maul', hidden: true, weapon: 'maul', fallback: 'mix',
    cadence: { work: 1, move: 0.85, burst: 0.55, mobility: 0.45 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.1, 0.66, -0.14], dir: [0.45, 0.88, 0] },
    idle: { bounce: 0.2, sway: 0.5, rock: 0.35 },
    attacks: { maceOverhead: 0.6, maceSide: 0.4 },
    combos: { 'maceSide maceOverhead': 0.6, 'maceOverhead maceSide': 0.4 },
    comboChance: 0.35,
    tempo: 1.35,
    defences: { weaponBlock: 0.3, stepBack: 0.5, slip: 0.2 },
    defendChance: 0.5,
    headMovement: 0.1,
    plans: { pressure: 1.3, brawler: 1.1, counter: 0.6, outboxer: 0.4 },
    pressure: 0.25,
  },
  // Scissor: in scale and a smooth helmet, the left arm cased in a steel
  // tube ending in a crescent blade that parries and slashes, the gladius in the right.
  scissor: {
    label: 'Scissor', weapon: 'gladius', shield: 'scissores', fallback: 'mix',
    cadence: { work: 1.2, move: 0.9, burst: 0.6, mobility: 0.4 },
    stance: { blade: 0.45, crouch: 0.08, width: 1.2, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.6, -0.14], dir: [1, 0.2, 0.05] },
    shieldGuard: [0.36, 0.78, 0.06],
    idle: { bounce: 0.25, sway: 0.5, rock: 0.3 },
    attacks: { gladiusThrust: 0.4, gladiusCut: 0.3, crescentSlash: 0.3 },
    combos: { 'crescentSlash gladiusThrust': 0.6, 'gladiusThrust crescentSlash': 0.4 },
    comboChance: 0.45,
    tempo: 1.3,
    defences: { shieldBlock: 0.55, weaponBlock: 0.15, stepBack: 0.3 },
    defendChance: 0.62,
    headMovement: 0.08,
    plans: { pressure: 1.3, brawler: 0.8, counter: 1, outboxer: 0.5 },
    pressure: 0.3,
  },
  gladius: {
    label: 'Gladius and parma', hidden: true, weapon: 'gladius', shield: 'parma', fallback: 'mix',
    cadence: { work: 1.1, move: 0.9, burst: 0.6, mobility: 0.4 },
    stance: { blade: 0.45, crouch: 0.06, width: 1.15, lean: 0.12, guardHeight: 0 },
    weaponGuard: { hand: [0.08, 0.6, -0.14], dir: [1, 0.2, 0.05] },
    shieldGuard: [0.3, 0.72, 0.05],
    idle: { bounce: 0.3, sway: 0.6, rock: 0.3 },
    attacks: { gladiusThrust: 0.55, gladiusCut: 0.33, shieldBash: 0.12 },
    tempo: 1.4,
    defences: { shieldBlock: 0.65, stepBack: 0.35 },
    defendChance: 0.6,
    headMovement: 0.1,
    plans: { pressure: 1.2, counter: 1, outboxer: 0.8, brawler: 0.5 },
    pressure: 0.25,
  },
};

// The combat bot: its forearms are its weapons (`mounted`). The right arm's
// AR-15 in use from afar, walking on as it fires (`advance`); the left
// arm's shotgun up as well on a man of its own within the buckshot's range
// (`paired`: two men at once, each arm aimed on its own, or both on one);
// in close (`switches`, the AI) the left's mace and the right's blade by
// turns, a blow each, one after the other as a combination. Never reloaded,
// never dropped.
const BOT = {
  cadence: { work: 1.3, move: 0.6, burst: 0.5, mobility: 0.3 },
  stance: { blade: 0.3, crouch: 0.05, width: 1.15, lean: 0.08, guardHeight: 0 },
  idle: { bounce: 0.05, sway: 0.2, rock: 0.1 },
  tempo: 1,
  defences: { guard: 0.6, stepBack: 0.4 },
  defendChance: 0.35,
  headMovement: 0,
  plans: { pressure: 2, brawler: 1, counter: 0.3, outboxer: 0.2 },
  pressure: 0.4,
};
// In close it does not rest between arms as a man between blows (`tempo`),
// and it presses (`pressure`): a machine does not tire or fear.
const BOT_CLOSE = { ...BOT, tempo: 0.7, pressure: 0.7, defences: { weaponBlock: 0.5, guard: 0.35, stepBack: 0.15 }, plans: { pressure: 2.5, brawler: 1.5, counter: 0.2, outboxer: 0.1 } };
// The blade arm's cuts and thrusts with the machine's weight stepped in
// behind them (`mass.body`, `shift`, `step`), as the mace's blows already
// carry it: a heavy blade on a heavy frame.
MOVES.botCut = { ...MOVES.gladiusCut, lean: 0.16, shift: 0.08, mass: { arm: 0.65, body: 0.05 } };
MOVES.botThrust = { ...MOVES.gladiusThrust, shift: 0.12, step: 1.8, mass: { arm: 0.65, body: 0.06 } };
MOVES.botSweep = { ...MOVES.forehand, shift: 0.06, mass: { arm: 0.65, body: 0.04 } };
STYLES.combatBot = {
  ...BOT, label: 'Combat bot', weapon: 'armRifle', fallback: 'mix',
  ranged: { flee: 0, rest: 0, runFor: 0, standFor: 2, close: 1.2, shotSeconds: 0.25, headShare: 0.3, between: [0.15, 0.2], move: 'fireRifle', holdGround: true, advance: 0.45, reloadSafe: Infinity },
  // The shotgun arm within 10 m, a shell every 0.9 s (a pump's cycle), on its man to 0.15 rad; swung out no more than 100° from the front.
  paired: { weapon: 'armShotgun', within: 10, every: 0.9, settled: 0.15, arc: 1.75 },
  switches: [{ to: 'botMace', within: 2.2 }],
  // The rifle arm low and forward.
  weaponGuard: { hand: [0.2, 0.62, -0.14], dir: [1, -0.35, 0.05] },
  attacks: { fireRifle: 1 },
};
STYLES.botMace = {
  ...BOT_CLOSE, label: 'Combat bot (mace arm)', hidden: true, weapon: 'armShotgun', fallback: 'mix',
  switches: [{ to: 'combatBot', beyond: 3.5 }, { to: 'botBlade', strikes: 1 }],
  weaponGuard: { hand: [0.12, 0.66, 0.14], dir: [0.45, 0.88, -0.05] },
  attacks: { maceOverheadLeft: 0.55, maceSideLeft: 0.45 },
};
STYLES.botBlade = {
  ...BOT_CLOSE, label: 'Combat bot (blade arm)', hidden: true, weapon: 'armRifle', fallback: 'mix',
  switches: [{ to: 'combatBot', beyond: 3.5 }, { to: 'botMace', strikes: 1 }],
  weaponGuard: { hand: [0.1, 0.62, -0.12], dir: [1, 0.3, 0.05] },
  attacks: { botCut: 0.45, botThrust: 0.35, botSweep: 0.2 },
};

// What a robot dog carries on its back (src/robotdogs.js, body.js PRESETS.dogGo2, .dogSpot, .dogVision60), fought
// from it as a rider fights from the saddle (riding.js ride): hidden from the builder's style pick (a man given one has
// nothing to fight with it; the robot dog is chosen as a character).
// - Go2: nothing; it runs at his legs (riding.js's charge and pass, the body's crash: physics/mounted.js rideDown).
// - Spot: its arm's gripper snatched at his leg as it passes (`gripLeg`: the arm swung at the knee, a pull more than a
//   blow: 130 N at the gripper, ~1 kg of arm at its end).
// - Vision 60: its SPUR rifle turret, from its back, keeping off as a horse archer does (riding.js `archer.gunRadius`).
MOVES.gripLeg = { ...MOVES.swipeR, zones: ['legs'], harm: undefined, shove: 0.5, contactSeconds: 0.02 };
const DOG_CORE = { ...BOT, hidden: true, fallback: 'dogRam', defences: {}, defendChance: 0, plans: { pressure: 1 } };
STYLES.dogRam = { ...DOG_CORE, label: 'Robot dog (ram)', attacks: {} };
// (Its arm carried folded low over its back between grabs: `guardHeight`.)
STYLES.dogGrip = { ...DOG_CORE, label: 'Robot dog (gripper arm)', stance: { ...BOT.stance, guardHeight: -0.6 }, attacks: { gripLeg: 1 } };
// (Its shots ~0.9 s apart on average, `between` [least, + up to]: a semi-automatic rifle on a motor-laid mount that settles
// from each kick within a few tenths of a second, fired as soon as it is laid again.)
STYLES.dogTurret = {
  ...DOG_CORE, label: 'Robot dog (rifle turret)', weapon: 'turretRifle',
  ranged: { flee: 0, rest: 0, runFor: 0, standFor: 2, close: 1.2, shotSeconds: 0.25, headShare: 0.2, between: [0.5, 0.8], move: 'fireRifle', holdGround: true, advance: 0.45, reloadSafe: Infinity },
  weaponGuard: { hand: [0.2, 0.62, -0.14], dir: [1, -0.1, 0.05] },
  attacks: { fireRifle: 1 },
};

// The spear's ways with a people's own spear: the ashigaru's yari, the rebel's pitchfork.
STYLES.yari = { ...STYLES.spear, label: 'Yari', weapon: 'yari' };
// The spears of a people whose spear was not the war spear's length (weapons.js `qiang`, `qiLongSpear`, `nagaeYari`): the
// spear's ways with the Chinese qiang; the pike's (held a third of the way up, kept at its full length) with the long
// spear of Qi Jiguang's squads and the ashigaru's long pole. Taken up for the spear or the yari by the man's kit (a style's
// `own`: physics.js ownStyle), whoever made him.
STYLES.qiang = { ...STYLES.spear, label: 'Qiang', weapon: 'qiang', hidden: true, custom: true };
STYLES.qiLongSpear = { ...STYLES.pike, label: 'Long spear', weapon: 'qiLongSpear', hidden: true, custom: true };
STYLES.nagaeYari = { ...STYLES.pike, label: 'Nagae-yari', weapon: 'nagaeYari', hidden: true, custom: true };
// The musketeer of the 18th c.: the matchlock man's ways with the flintlock, a little quicker to the next shot (its cartridge).
// Its bayonet fixed, a man on him is met with the point, the musket kept (`emptyStyle`: ai.js, as the three-eyed gun is
// kept to club with): the drill books' bayonet exercise (the British 1805 and the French), the spear's thrusts and jabs with
// the musket in both hands, the butt swung when he is too close for the point.
// Drilled to hold his fire (`holdFire`: ai.js gunfight): the line's volley given at the range the musket carries true, not
// thrown away at the distance (the British drill of the 1800s-40s: the fire held, a volley close, then the bayonet).
STYLES.flintlock = { ...STYLES.matchlock, label: 'Flintlock musket', weapon: 'flintlock', emptyStyle: 'bayonet', ratedAs: 'matchlock', ranged: { ...STYLES.matchlock.ranged, holdFire: true } };
STYLES.bayonet = { ...STYLES.spear, label: 'Bayonet', hidden: true, weapon: 'flintlock', fallback: 'mix',
  attacks: { spearThrust: 0.55, spearJab: 0.3, spearSweep: 0.15 } };
// The spear-gun (weapons.js spearGun; the Order of the Plumb Line's lay brothers): the matchlock man's ways, the fire held for
// the range the gun carries true (`holdFire`, as the line's), one shot; then (`emptyStyle`) the point's: the bayonet's thrusts
// with the gun in both hands, and set for horse when horse comes (ai.js keepBraces; physics/setpoint.js).
STYLES.spearGun = { ...STYLES.matchlock, label: 'Spear-gun', weapon: 'spearGun', emptyStyle: 'spearGunPoint', ratedAs: 'matchlock', ranged: { ...STYLES.matchlock.ranged, holdFire: true } };
STYLES.spearGunPoint = { ...STYLES.spear, label: 'Spear-gun point', hidden: true, weapon: 'spearGun', fallback: 'mix',
  attacks: { spearThrust: 0.55, spearJab: 0.3, spearSweep: 0.15 } };
// The cuirassier's heavy straight sword (weapons.js heavySword): on foot, the arming sword's plain cuts and thrusts, the point
// first (the French drill's); in the saddle the same, his own sword ridden with (`rideWith: 'own'`).
STYLES.heavySword = { ...STYLES.joan, label: 'Heavy cavalry sword', weapon: 'heavySword', ratedAs: 'joan', attacks: { gladiusThrust: 0.55, gladiusCut: 0.4, forehand: 0.05 } };
// The hunter of the Upper Palaeolithic: the spear-thrower's darts from as far as he can be sure of a hit (~20 m), then the
// stone-tipped spear in both hands (`fallback`: the thrower let fall once the darts are gone or a man is on him).
STYLES.stoneSpear = { ...STYLES.spear, label: 'Stone-tipped spear', weapon: 'stoneSpear', ratedAs: 'spear' };
STYLES.atlatl = { ...STYLES.crossbow, label: 'Spear-thrower', weapon: 'atlatl', fallback: 'stoneSpear', ratedAs: 'spear',
  ranged: { ...STYLES.crossbow.ranged, reach: 20, close: 3, shotSeconds: 0.55, reloadSafe: 4 }, weaponGuard: { hand: [0.02, 0.85, -0.1], dir: [0.9, 0.35, 0.05] } };
// The legionary before the lines meet: the pilum held up behind the scutum, thrown from within 15 m (`reach`), then his
// sword drawn and the legionary's ways (`fallback`: physics.js rearm, the pilum gone).
// (Left out for now, 2026-11-19: no kit or man carries it and the builders do not offer it; `passive` keeps it off the pickers.)
STYLES.pilum = { ...STYLES.crossbow, passive: true, label: 'Pilum', weapon: 'pilum', shield: 'scutum', shieldGuard: STYLES.legionary.shieldGuard, fallback: 'legionary',
  ranged: { ...STYLES.crossbow.ranged, reach: 15, shotSeconds: 0.6, reloadSafe: 0, line: true }, weaponGuard: { hand: [0.02, 0.85, -0.1], dir: [0.9, 0.35, 0.05] } };
// The halberdier: the war hammer's two-handed ways (the chop from above and the side, the thrust), the axe for the hammer.
STYLES.halberd = { ...STYLES.warhammer, label: 'Halberd', weapon: 'halberd' };
STYLES.halberdEtched = { ...STYLES.warhammer, label: 'Etched halberd', weapon: 'halberdEtched' };
// The zweihander's moves (weapons.js zweihander), as the Doppelsöldner's sword is shown handled (the Landsknecht reenactor's
// clips: carried on the right shoulder, the blade wheeled round the body in figure-eights, the left hand on the ricasso;
// the sparring clip: big committed cuts from high, wide flat sweeps, thrusts from a low guard with passing steps) and as the
// 16th-century German two-hand sword plays have it (the Oberhau from the shoulder, the Mittelhau across, the Unterhau rising,
// the Stich). Nothing in them is the sword's speed or force: the hands are taken along the path and the 3 kg blade follows
// as fast as the muscles turn its inertia (physics.js), longer paths than the long sword's for a longer blade.
// - zweiOberhau: from the shoulder carry (the blade laid back over the right shoulder, the hands by the right ear), down
//   through him on the diagonal to the left hip; the trunk turning through, a step behind it.
// - zweiOberhauLinks: the same from the left shoulder down to the right hip: the wheel back. Chained after the first (the
//   style's combos) the blade, carried on past his left hip and up behind the left shoulder by its own momentum, comes round
//   again from the other side: the figure-eight.
// - zweiMittelhau: the wide flat cut across at his ribs and arms, carried on through (`sweep`): the cut that kept a ring
//   clear before the pikes.
// - zweiUnterhau: rising from low on the right, up through his arms and chin.
// - zweiStich: the thrust from the low guard (point at his face, hilt at the hip), a passing step in behind it.
// - ricassoStich: the close thrust, the left hand up on the leather of the ricasso (`offAlong`: weapons.js offHandAlong), the
//   hilt drawn back to the right hip and the point driven short and rising, the body leaning in: for a man already inside
//   the long blade's reach (`reach` close).
// `refWeapon`: priced against the zweihander itself (`cost` as written: between the long sword's ~0.034 a cut and the war
// hammer's 0.045), so a lighter sword made to swing them would cost less (physics/effort.js swingEffort).
Object.assign(MOVES, {
  zweiOberhau: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'zweihander', mode: 'swing', grip: 'two', from: { hand: [-0.02, 0.98, -0.18], dir: [-0.6, 0.55, -0.55] }, mid: [0.9, 0.15, 0.1], to: { hand: [0.27, 0.4, 0.2], dir: [0.4, -0.75, 0.55] }, windup: 0.2, extendUntil: 0.46, duration: 0.9, twist: -0.6, lean: 0.14, shift: 0.08, cost: 0.04, mass: { arm: 0.65, body: 0.045 }, rotation: 0.85, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.72 },
  zweiOberhauLinks: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'zweihander', mode: 'swing', grip: 'two', from: { hand: [0.04, 0.95, 0.14], dir: [-0.55, 0.6, 0.6] }, mid: [0.9, 0.15, -0.1], to: { hand: [0.27, 0.42, -0.22], dir: [0.4, -0.75, -0.55] }, windup: 0.2, extendUntil: 0.46, duration: 0.9, twist: 0.45, lean: 0.14, shift: 0.08, cost: 0.04, mass: { arm: 0.6, body: 0.04 }, rotation: 0.85, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.72 },
  zweiMittelhau: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'zweihander', mode: 'swing', grip: 'two', sweep: true, from: { hand: [0.02, 0.72, -0.32], dir: [-0.35, 0.15, -0.95] }, mid: [1, 0.05, 0], to: { hand: [0.2, 0.66, 0.3], dir: [0.1, 0.05, 1] }, windup: 0.2, extendUntil: 0.48, duration: 0.95, twist: -0.9, lean: 0.07, shift: 0.06, cost: 0.042, mass: { arm: 0.65, body: 0.05 }, rotation: 0.85, zones: ['body', 'head'], reach: 'weapon', contactAt: 0.72 },
  zweiUnterhau: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'zweihander', mode: 'swing', grip: 'two', from: { hand: [0.12, 0.4, -0.24], dir: [0.3, -0.6, -0.7] }, mid: [0.9, 0.1, 0], to: { hand: [0.12, 0.9, 0.14], dir: [0.3, 0.8, 0.5] }, windup: 0.18, extendUntil: 0.44, duration: 0.85, twist: 0.35, lean: 0.05, shift: 0.05, cost: 0.036, mass: { arm: 0.6, body: 0.035 }, rotation: 0.85, zones: ['body'], reach: 'weapon', contactAt: 0.7 },
  zweiStich: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'zweihander', mode: 'thrust', grip: 'two', from: { hand: [0.26, 0.55, -0.04], dir: [1, 0.2, 0] }, windup: 0.1, extendUntil: 0.38, duration: 0.65, twist: -0.25, lean: 0.18, shift: 0.12, depth: 0.3, step: 2.0, cost: 0.03, mass: { arm: 0.65, body: 0.06 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  ricassoStich: { kind: 'strike', limb: 'rHand', path: 'blade', refWeapon: 'zweihander', mode: 'thrust', grip: 'two', offAlong: 0.2, from: { hand: [-0.12, 0.56, -0.1], dir: [1, 0.35, 0] }, windup: 0.12, extendUntil: 0.36, duration: 0.62, twist: -0.35, lean: 0.24, shift: 0.14, depth: 0.25, step: 1.4, cost: 0.03, mass: { arm: 0.75, body: 0.1 }, rotation: 0.5, zones: ['body', 'head'], reach: 'close' },
});
// The Doppelsöldner's zweihander (weapons.js zweihander): a drilled swordsman's ways, as the long sword's (its share of blocks,
// how often he answers a blow), with the zweihander's own cuts and thrusts. The guard is the low one of the sparring clip
// (the long sword's Pflug: hilt at the right hip, the point up at his face), the long blade keeping a man off; the wheel
// (zweiOberhau into zweiOberhauLinks) the commonest chain. Nothing here is set to make it block better: it blocks as often
// as the long sword's man chooses to, and whether the block holds is the blade's and the hilt's (physics.js clashWeapons,
// physics/hilt.js, physics/deflect.js). Rests between cuts a little longer than the long sword's (`tempo` 1.1 to its 1).
// The hilt in that guard, and the thrust's chamber (zweiStich `from`), are held a quarter of his height before him, not at the
// long sword's 0.15-0.17: the left hand is 0.32 m behind the right on the zweihander's grip (weapons.js `spacing`), and with the
// hilt any nearer the pommel would lie in his own hips; the body pushed that hand off the grip (measured in bouts: the hands a
// median 8 cm apart along the sword and 11 cm off its line, the sword held as in one hand), where now it is on the pommel.
STYLES.zweihander = {
  label: 'Zweihander', weapon: 'zweihander', fallback: 'mix',
  cadence: { work: 1.3, move: 0.7, burst: 0.65, mobility: 0.55 },
  stance: { blade: 0.42, crouch: 0.06, width: 1.25, lean: 0.06, guardHeight: 0 },
  weaponGuard: { hand: [0.25, 0.55, -0.05], dir: [1, 0.5, 0.03] },
  idle: { bounce: 0.15, sway: 0.4, rock: 0.3 },
  attacks: { zweiOberhau: 0.28, zweiOberhauLinks: 0.1, zweiMittelhau: 0.24, zweiUnterhau: 0.1, zweiStich: 0.2, ricassoStich: 0.08 },
  combos: { 'zweiOberhau zweiOberhauLinks': 0.35, 'zweiMittelhau zweiOberhau': 0.2, 'zweiStich zweiOberhau': 0.2, 'zweiUnterhau zweiOberhau': 0.15, 'zweiOberhauLinks zweiOberhau': 0.1 },
  comboChance: 0.5,
  tempo: 1.1,
  defences: { weaponBlock: 0.7, stepBack: 0.25, guard: 0.05 },
  defendChance: 0.8,
  headMovement: 0.08,
  plans: { outboxer: 1.4, counter: 1.1, pressure: 0.9, brawler: 0.4 },
  pressure: 0.08,
  rangeInside: 0.15,
};
// The dangpa's man: the spear's ways, but the fork held up to meet the blow (catch a blade between the prongs and beat it
// down) before the thrust, the heavy head slower to bring round (Jixiao xinshu: the dangpa guards the spears' flank).
STYLES.dangpa = { ...STYLES.spear, label: 'Dangpa', weapon: 'dangpa', tempo: 0.9, defences: { weaponBlock: 0.65, stepBack: 0.35 }, defendChance: 0.8, attacks: { spearThrust: 0.5, spearJab: 0.3, spearSweep: 0.2 } };
STYLES.pitchfork = { ...STYLES.spear, label: 'Pitchfork', weapon: 'pitchfork' };
// The flanged mace without a shield: the steppe horseman's sidearm, its guard the haft across.
STYLES.mace = { ...STYLES.maceShield, label: 'Mace', hidden: true, shield: undefined, shieldGuard: undefined, defences: { weaponBlock: 0.45, stepBack: 0.55 } };
// The Khan's guard (kheshig): a quick volley of up to five arrows, standing his ground,
// then the bow let fall and straight in with the mace, never keeping away as an archer would.
STYLES.kheshigBow = {
  ...STYLES.steppeBow,
  label: "Khan's guard: bow and mace",
  fallback: 'mace',
  ranged: { ...STYLES.steppeBow.ranged, between: [0.25, 0.4], holdGround: true, charge: 3, volley: 5 },
};

// A Cuman of a khan's retinue: the heavy horse archer's way, as the kheshig's (a quick volley standing his ground, then
// in), the bow let fall for the sabre at his belt (his kit's sidearm), not a mace: the Cumans' graves hold the sabre.
STYLES.cumanBow = {
  ...STYLES.kheshigBow,
  label: 'Cuman: bow and sabre',
  // (As the bow's: his kit's sidearm first, rearm in physics.js.)
  fallback: 'mix',
};

// The kılıç of the Sultan's men (WEAPONS.kilij): the sabre's ways with the longer, deeper-curved blade, alone (the sidearm
// drawn: `hidden`, as the sabre's) and with the kalkan (Osman's gazi, the sipahi's sabre men).
STYLES.kilij = { ...STYLES.saber, label: 'Kilij', weapon: 'kilij' };
STYLES.kilijShield = { ...STYLES.saberShield, label: 'Kilij and kalkan', weapon: 'kilij' };

// The Bayara with the banners' heavy spear (WEAPONS.manchuLance): from the saddle, couched and driven home at the gallop
// as the lance is (`couchedCharge`: physics/mounted.js, riding.js passLance), the long point kept after; on foot, fought
// as the war spear is (the spear's thrusts and its keeping at the point), never couched at a run (`saddleOnly`: a man on
// foot does not run at a line with a spear under his arm). Losing it, the dao at his belt (his kit's sidearm).
STYLES.bayaraLance = {
  ...STYLES.spear,
  label: 'Bayara: heavy spear', weapon: 'manchuLance', fallback: 'mix',
  weaponGuard: { hand: [-0.04, 0.6, -0.1], dir: [1, 0.1, 0] },
  couchedCharge: { ...STYLES.lance.couchedCharge, saddleOnly: true },
};

// The Iron Pagoda (铁浮屠) with his heavy spear: the Jin heavy horseman's first weapon was the spear (枪), couched from the
// saddle and kept at the point on foot, as the Bayara's (the banners were the Jurchens' heirs, and their heavy spear,
// WEAPONS.manchuLance, the same long-headed horseman's qiang); the wolf-tooth mace hung at his saddle for when the spear
// was lost (his kit's sidearm, STYLES.langya below: `fallback` 'mix' so the kit's is drawn, physics.js rearm). Its
// buckler gone: a two-handed spear leaves no hand for it (the user's call, 2026-11-08).
STYLES.jinLance = { ...STYLES.bayaraLance, label: 'Jin heavy spear' };
// The Ming border horseman with his cavalry spear (骑兵长枪): the horseman's qiang of the same family as the banners'
// (WEAPONS.manchuLance), long-headed, its shaft thick for the saddle; Qi Jiguang's northern cavalry (Lianbing shiji, 1571)
// carried long spears among its hand arms beside the bows, the three-eyed guns and the cudgels. Couched at the gallop as
// the Bayara's, kept at the point after; losing it, the dao (his kit's sidearm). (Was the foot's war spear thrust from the
// hand, STYLES.spear: the user's call, 2026-11-09.)
// (`ratedAs`: rated as the war spear he fought with, roster.js ratingOf, until tools/ratings.js is next run.)
STYLES.mingLance = { ...STYLES.bayaraLance, label: 'Ming cavalry spear', ratedAs: 'spear' };
// The Han armoured horseman with his long spear (矛, mao; the ji, 戟, the same length with a side blade, fought the same way
// from the saddle): Wei Qing's and Huo Qubing's heavy horse rode into the Xiongnu with it. Held in both hands and driven home
// at the gallop with the horse's weight behind it, as the cataphract's kontos was, no stirrups needed for that; kept at the
// point after; on foot, the war spear's thrusts. Its own mao (WEAPONS.hanMao: ~2.9 m, shorter than the later qiang);
// losing it, the sword at his side (his kit's sidearm).
STYLES.hanLance = { ...STYLES.mingLance, label: 'Han cavalry spear', weapon: 'hanMao' };
// The Han dao-and-shield man (刀盾手): the ring-pommel dao (WEAPONS.huandao) and the tall lacquered shield (SHIELDS.hanShield)
// held square before him: cut over its rim and behind it, the shield taking what comes. The late Roman's sword-and-oval
// shield guard (the shield held a little lower and further out than a small round one: it covers shoulder to knee).
STYLES.hanDaoShield = { ...STYLES.swordShield, label: 'Han dao and shield', weapon: 'huandao', shield: 'hanShield', shieldGuard: [0.32, 0.6, 0.08], ratedAs: 'swordShield' };
// The wolf-tooth mace alone (his sidearm, drawn once the spear is lost): the mace and buckler's blows, its guard the haft
// across as the flanged mace's alone (STYLES.mace), no shield to block with.
STYLES.langya = { ...STYLES.langyaShield, label: 'Wolf-tooth mace', hidden: true, shield: undefined, shieldGuard: undefined, defences: { weaponBlock: 0.45, stepBack: 0.55 } };

// The Bayara (the banners' guard): a few heavy arrows from the Manchu bow at close range, standing his ground, then the
// bow let fall and straight in with the saber at his belt (his kit's sidearm), as the guard rode into a broken line.
STYLES.bayaraBow = {
  ...STYLES.manchuBow,
  label: 'Bayara: Manchu bow and saber',
  ranged: { ...STYLES.manchuBow.ranged, volley: 3, charge: 3 },
};

// The Forger's own (Level Mode): the arming sword and an iron buckler held out to parry, a quicker and lighter hand than the heater.
STYLES.armingBuckler = {
  ...STYLES.templar,
  label: 'Arming sword and buckler', hidden: true, shield: 'buckler',
  shieldGuard: [0.32, 0.74, 0.05],
  tempo: 1.35,
  defences: { shieldBlock: 0.7, stepBack: 0.3 },
  defendChance: 0.66,
  headMovement: 0.1,
  pressure: 0.2,
};

// ---- Late antiquity: the late Roman foot and the Goths of 451, the Parthian cataphract ----
// (The battles' own, `hidden` from the builder's pick until each has a character of its own in PRESETS.)
// The spatha alone, cut and thrust as the arming sword is (the sidearm drawn; a horseman's sword).
STYLES.spatha = { ...STYLES.joan, label: 'Spatha', weapon: 'spatha', hidden: true };
// The late Roman infantryman's way: the spear (hasta) overhand over the rim of the big oval shield, the
// shield square before him (Vegetius; the foulkon of the Strategikon); losing the spear, the spatha (his kit's).
STYLES.spearOval = { ...STYLES.hoplomachus, label: 'Spear and oval shield', hidden: true, shield: 'oval', fallback: 'mix', shieldGuard: [0.32, 0.6, 0.08] };
STYLES.spathaOval = { ...STYLES.templar, label: 'Spatha and oval shield', hidden: true, weapon: 'spatha', shield: 'oval' };
// The Goths' the same with the round shield of planks.
STYLES.spearRound = { ...STYLES.hoplomachus, label: 'Spear and round shield', hidden: true, shield: 'germanic', fallback: 'mix' };
STYLES.spathaRound = { ...STYLES.templar, label: 'Spatha and round shield', hidden: true, weapon: 'spatha', shield: 'germanic' };
// The cataphract's kontos: the lance's charge (one charge with the point driven home, the horse's weight
// behind it, then the sword), with the longer, two-handed pike of the Parthian and Sarmatian horse.
STYLES.kontos = { ...STYLES.lance, label: 'Kontos', weapon: 'kontos', hidden: true };

/** Styles a player can pick (a fallback such as the drawn gladius is not one). */
export const STYLE_KEYS = Object.keys(STYLES).filter((key) => !STYLES[key].hidden);
// The styles the custom builder offers: the pickers' and those kept out of them but built to order (`custom`: the flamethrower).
// Whose spear is whose (set last, so no style made from the spear's above takes it: `own`: his kit's key, else his faction's, to the style he fights with instead): the Ming garrison
// and brigandine men and the banners' foot and guard the qiang, Qi's southern infantry their long spear, the ashigaru
// their long pole (the samurai keeps his own yari). The VOC pikeman has the pike (cast.js europeanSoldier).
STYLES.spear.own = { mingGarrison: 'qiang', mingBrigandine: 'qiang', mingEliteInfantry: 'qiLongSpear', bannerArmour: 'qiang', bayara: 'qiang', ashigaru: 'nagaeYari' };
STYLES.yari.own = { ashigaru: 'nagaeYari' };
export const CUSTOM_STYLE_KEYS = Object.keys(STYLES).filter((key) => !STYLES[key].hidden || STYLES[key].custom);

/**
 * Game plans the AI switches between within a bout, as adjustments to its
 * style: distance kept (m), tempo and pressure (multipliers on the style's),
 * defence (multiplier on its chance), extra counters, and the share of
 * attacks thrown heavy. `weight` is how often each is picked at random.
 */
export const STRATEGIES = {
  outboxer: { label: 'out-boxing', weight: 1, range: 0.15, tempo: 1.15, pressure: 0.3, defend: 1.15, counter: 0, heavy: 0.02, cadence: { work: 0.7, move: 1.5, burst: 0.8, mobility: 1.5 } },
  pressure: { label: 'pressure', weight: 1, range: -0.1, tempo: 0.75, pressure: 2.2, defend: 0.85, counter: 0, heavy: 0.05, cadence: { work: 1.6, move: 0.5, burst: 1.3, mobility: 0.6 } },
  counter: { label: 'counter-punching', weight: 0.8, range: 0.05, tempo: 1.5, pressure: 0.6, defend: 1.25, counter: 0.35, heavy: 0.06, cadence: { work: 0.6, move: 1.4, burst: 0.7, opening: 2 } },
  brawler: { label: 'brawling', weight: 0.6, range: -0.05, tempo: 0.9, pressure: 1.5, defend: 0.6, counter: 0, heavy: 0.15, cadence: { work: 1.4, move: 0.4, burst: 1.5, mobility: 0.3 } },
};

/** Which moves the style can use, for the player's pad. */
export function movesFor(styleKey) {
  return Object.keys(STYLES[styleKey]?.attacks ?? STYLES.boxing.attacks);
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/**
 * Local targets for a strike at time t, aimed at `aim`.
 * `form` (optional) is how this man kicks: `ceiling` and `kneeCeiling` the highest his foot and his knee go (stancefit.js
 * kickCeiling: his hips' range and his legs' strength), and `chamber` (his style's `kick.chamber`, 0 to 1) how far the knee is
 * folded up before the leg goes out (taekwondo's chambered kicks), against the open swing of the leg (a Muay Thai kick).
 * @returns {object} any of lHand, rHand, lElbow, rElbow, lFoot, rFoot, lKnee, rKnee
 */
export function strikeTargets(move, t, aim, body, followThrough, form = null) {
  const side = move.limb[0] === 'l' ? 1 : -1;
  const s = move.limb[0];
  const H = body.heightM;
  const windingUp = t < move.windup;
  const hipY = body.lengths.ankle + body.lengths.shank + body.lengths.thigh;
  // A kick goes no higher than his hips let it: aimed above that, it lands where it can.
  if (form?.ceiling && move.reach === 'leg' && aim[1] > form.ceiling) aim = [aim[0], form.ceiling, aim[2]];
  const chamber = form?.chamber ?? 0;
  switch (move.path) {
    case 'straight':
      return { [`${s}Hand`]: add(aim, [followThrough, 0, 0]) };
    case 'hook':
      return { [`${s}Hand`]: windingUp ? add(aim, [-0.2, 0.02, 0.38 * side]) : add(aim, [0.06, 0, -0.2 * side]) };
    case 'upper':
      return { [`${s}Hand`]: windingUp ? add(aim, [-0.18, -0.38, 0]) : add(aim, [0.06, 0.16, 0]) };
    case 'club':
      // Raised high over the shoulder, then down onto him and through.
      return { [`${s}Hand`]: windingUp ? add(aim, [-0.3, 0.5, 0.12 * side]) : add(aim, [0.08, -0.32, -0.02 * side]) };
    case 'swipe':
      // Opened wide out to the side, then swept round across him.
      return { [`${s}Hand`]: windingUp ? add(aim, [-0.25, 0.08, 0.6 * side]) : add(aim, [0.12, -0.05, -0.4 * side]) };
    case 'elbow': {
      // The elbow sweeps across at head height; the fist folds to the ear.
      const elbow = windingUp ? add(aim, [-0.32, 0.04, 0.42 * side]) : add(aim, [0.1, -0.02, -0.3 * side]);
      return { [`${s}Elbow`]: elbow, [`${s}Hand`]: add(elbow, [-0.06, 0.06, -0.16 * side]) };
    }
    case 'upElbow': {
      const elbow = windingUp ? add(aim, [-0.2, -0.32, 0.05 * side]) : add(aim, [0.04, 0.18, 0]);
      return { [`${s}Elbow`]: elbow, [`${s}Hand`]: add(elbow, [-0.05, 0.14, -0.04 * side]) };
    }
    case 'knee': {
      // Knee up and through; the foot tucks under and behind it.
      const knee = windingUp ? [0.15 * H, hipY * 0.85, 0.06 * side] : add(aim, [0.08, -0.02, 0]);
      return { [`${s}Knee`]: knee, [`${s}Foot`]: add(knee, [-0.22, -0.3, 0]) };
    }
    case 'roundhouse': {
      // Open out to the side, level with the target; then sweep the shin
      // across it and through.
      if (windingUp) {
        const open = add(aim, [-0.12, 0.04, 0.55 * side]);
        if (!chamber) return { [`${s}Foot`]: open };
        // Chambered: the knee drawn up and turned towards the line first (as high as the mark, no higher than his hips let
        // it), the foot folded in under it; the shin then snaps out round from the knee.
        const kneeY = Math.min(Math.max(aim[1], hipY) - 0.05 * H, form?.kneeCeiling ?? Infinity);
        const knee = [0.16 * H, kneeY, 0.12 * H * side];
        const folded = add(knee, [-0.04 * H, -body.lengths.shank * 0.55, 0.14 * H * side]);
        return { [`${s}Knee`]: knee, [`${s}Foot`]: [open[0] + (folded[0] - open[0]) * chamber, open[1] + (folded[1] - open[1]) * chamber, open[2] + (folded[2] - open[2]) * chamber] };
      }
      return { [`${s}Foot`]: add(aim, [0.06, 0, -0.35 * side]) };
    }
    case 'pushBoth': {
      // Both palms into his chest, a shoulder's width apart, and through.
      const through = windingUp ? -0.12 : followThrough;
      return { lHand: add(aim, [through, 0, 0.12]), rHand: add(aim, [through, 0, -0.12]) };
    }
    case 'teep': {
      // Knee up in front, then the sole drives straight out into the target.
      // (Chambered, the knee comes up higher, towards the mark, before the push: no higher than his hips let it.)
      if (windingUp) {
        const kneeY = Math.min(hipY * 0.98 + Math.max(0, aim[1] - hipY) * chamber * 0.6, form?.kneeCeiling ?? Infinity);
        return { [`${s}Foot`]: [0.12 * H, kneeY * 0.56, 0.05 * side], [`${s}Knee`]: [0.18 * H, kneeY, 0.05 * side] };
      }
      return { [`${s}Foot`]: add(aim, [followThrough * 0.8, 0, 0]) };
    }
    default:
      return {};
  }
}

// A long weapon's dead length (the player's step back, control.js CONTROL.spacing, and the AI's, ai.js AI.pointRoom): its
// striking part begins `deadFrom` m or more beyond the hands (weapon.spec.strikeFrom: a spear's head, a naginata's blade, a
// hammer's head on its haft), so a man nearer than that meets only the haft (WORLD.haft). A sword's edge starts at the guard.
export const POINT_ROOM = { deadFrom: 0.5 };

/**
 * Where a fighter's long weapon begins to strike, as a distance between hips (m): his reach, the dead length, and his man's
 * head's radius (as holdDistance). Null for a weapon that strikes from near the hands (POINT_ROOM.deadFrom), or none held.
 */
export function pointRoomOf(fighter, man) {
  const weapon = fighter.weapon?.held ? fighter.weapon.spec : null;
  if (!weapon || weapon.ranged || weapon.strikeFrom < POINT_ROOM.deadFrom) return null;
  return fighter.body.reach + weapon.strikeFrom + man.body.lengths.headRadius;
}

/** How far a move reaches from the attacker's pelvis, for choosing moves by distance. */
export function moveRange(move, body, weapon = null) {
  const legReach = body.lengths.thigh + body.lengths.shank;
  if (move.reach === 'gun') return 30;
  // A whip strikes with its thong's tip: its own `reach`, not its handle's length.
  if (move.reach === 'weapon' && weapon?.reach) return body.reach * 1.05 + weapon.reach;
  // (A sliding grip's move reaches with the length it holds out ahead, `lead`: physics/polegrip.js.)
  if (move.reach === 'weapon') return body.reach * 1.05 + (move.lead ?? weapon?.length ?? 0) * (move.mode === 'thrust' ? 0.9 : 0.85) + (move.lunge ?? 0) * body.heightM;
  // At the half-sword (`half`, weapons.js `halfSword`): a short spear, the hand on the blade reaching as far as a hand does
  // and the point only the blade beyond it.
  if (move.half && weapon?.halfSword) return body.reach * 1.05 + weapon.length * (1 - weapon.halfSword.along);
  if (move.reach === 'leg') return legReach * 1.25;
  if (move.reach === 'close') return body.reach * 0.95;
  return body.reach * 1.3;
}

// ---- The player's blows from either side (the tap on his man: fightui/logic.js) ----
//
// A tap on the left or the right of his man is a blow from that side, whatever the weapon. A style's swings mostly come
// from one side (a right-hander's forehand); the other side's are made here as data, each the mirror of one he has: the
// hand's path and the blade's line turned over across his middle (local z), and the trunk's turn the other way (`twist`).
// The same hand makes it (a backhand: the sword arm comes across), the empty hands the other's (a right hook for the left).
// A style that only thrusts (a pike, a dagger, a trident) gets the thrust made from out on either side, angled in at him.
// These are the player's only: the AI keeps its own (`attacks`), so its fights are as they were.

export const TAP_SIDES = {
  // A swing whose hand crosses less than this (share of height) is straight down the middle (an overhead cut).
  lateral: 0.12,
  // A thrust angled in from a side: its hand that far out (share of height), its point turned in by this much.
  angledHand: 0.2,
  angledIn: 0.45,
  // A backhand brings the weapon arm across the body before it can swing: its wind-up is this much (s) longer.
  backhandWindup: 0.1,
  // The empty-handed paths that come round from the striking limb's side; those that go straight in or up are the middle's.
  limbPaths: new Set(['hook', 'swipe', 'elbow', 'roundhouse', 'club']),
  // A weapon that only swings (a mace, a club, a war hammer's head): a short jab straight in with its head, for a tap on
  // the middle of him. A whip has none (its thong cannot be driven).
  jab: { kind: 'strike', path: 'blade', mode: 'thrust', tapName: ['Jab', 'with the head'], from: { hand: [0.1, 0.62, 0.1], dir: [1, 0.1, 0] }, windup: 0.1, extendUntil: 0.32, duration: 0.6, twist: 0.45, lean: 0.14, shift: 0.08, depth: 0.15, step: 1.2, cost: 0.022, extendShare: 0.7, mass: { arm: 0.6, body: 0.04 }, rotation: 0.6, zones: ['body', 'head'], reach: 'weapon' },
  noJab: new Set(['whip']),
};

/**
 * The side a blow comes from, in his frame: +1 his +z side, −1 his −z, 0 down the middle. (Seen from behind him, as the
 * follow camera sees him, +z is the screen's right.) A swing comes from where it starts, across to where it ends; a
 * hook or a kick round from the limb's own side; a thrust (but an angled one), a straight blow, an uppercut down the middle.
 */
export function blowSide(spec) {
  if (!spec || spec.kind !== 'strike') return 0;
  if (spec.path === 'blade') {
    if (spec.mode === 'thrust' || !spec.to) return spec.angled ?? 0;
    const across = spec.from.hand[2] - spec.to.hand[2];
    return Math.abs(across) < TAP_SIDES.lateral ? 0 : Math.sign(across);
  }
  if (TAP_SIDES.limbPaths.has(spec.path)) return spec.limb?.[0] === 'l' ? 1 : -1;
  return 0;
}

const tapFlip = (v) => v && [v[0], v[1], -v[2]];

/** A blow turned over across his middle: a weapon's in the same hand (its path and line mirrored), an empty hand's in the other. */
function tapMirror(name, spec) {
  const change = { mirrorOf: name, twist: -(spec.twist ?? 0) };
  if (spec.turn !== undefined) change.turn = -spec.turn;
  if (spec.path !== 'blade') return { ...spec, ...change, limb: spec.limb.replace(/^[lr]/, (side) => (side === 'l' ? 'r' : 'l')) };
  const place = (at) => at && { ...at, hand: tapFlip(at.hand), dir: tapFlip(at.dir) };
  const mirror = { ...spec, ...change, from: place(spec.from), to: place(spec.to), mid: tapFlip(spec.mid), counterArm: tapFlip(spec.counterArm) };
  // (Across from the hand's own side: a backhand, the arm brought over first.)
  if (blowSide(mirror) === (spec.limb[0] === 'l' ? -1 : 1)) {
    const more = TAP_SIDES.backhandWindup;
    Object.assign(mirror, { windup: spec.windup + more, extendUntil: spec.extendUntil + more, duration: spec.duration + more });
  }
  return mirror;
}

/** A thrust made from out on one side (`side`, his frame) and angled in at him. */
function tapAngled(name, spec, side) {
  const [x, y] = spec.from.hand;
  const [dx, dy] = spec.from.dir;
  const dir = [dx, dy, -side * TAP_SIDES.angledIn * Math.hypot(dx, dy)];
  return { ...spec, mirrorOf: name, angled: side, from: { ...spec.from, hand: [x, y, side * TAP_SIDES.angledHand], dir } };
}

/** Whether a style's blow `a` already has its fellow from the other side in `b` (the same path, about the same heights). */
function tapFellows(a, b) {
  if (a.path !== b.path || blowSide(b) !== -blowSide(a)) return false;
  if (a.path !== 'blade') return a.zones.join() === b.zones.join() && (a.limb.endsWith('Hand') === b.limb.endsWith('Hand'));
  // (Two blades: the other hand's cut from the other side is its fellow, as the wakizashi's is the katana's.)
  return a.mode === b.mode && Math.abs(a.from.hand[1] - b.from.hand[1]) < 0.12 && Math.abs(a.to.hand[1] - b.to.hand[1]) < 0.15;
}

/** The player's extra blows for each style (names in MOVES), made once. */
export const TAP_MOVES = {};
for (const [key, style] of Object.entries(STYLES)) {
  const own = Object.keys(style.attacks ?? {}).filter((name) => MOVES[name]?.kind === 'strike' && !MOVES[name].art && !MOVES[name].with && !MOVES[name].bash && !MOVES[name].push);
  const added = [];
  const has = () => [...own, ...added].map((name) => MOVES[name]);
  for (const name of own) {
    const spec = MOVES[name];
    if (!blowSide(spec) || has().some((other) => tapFellows(spec, other))) continue;
    // An empty hand's fellow may be a move already made (a rear hook for the hook, a left club for the right).
    const made = Object.keys(MOVES).find((other) => !MOVES[other].art && MOVES[other].kind === 'strike' && !MOVES[other].mirrorOf && tapFellows(spec, MOVES[other]) && spec.path !== 'blade');
    const mirror = made ?? `${name}Mirror`;
    if (!made) MOVES[mirror] ??= tapMirror(name, spec);
    added.push(mirror);
  }
  // Nothing from the sides at his body, or at his head: the thrust he has (that reaches there), angled in from each.
  const bare = (zone) => !has().some((spec) => blowSide(spec) && spec.zones.includes(zone));
  const thrusts = own.filter((name) => MOVES[name].path === 'blade' && MOVES[name].mode === 'thrust' && !MOVES[name].couched && !MOVES[name].hilt);
  const angledFor = new Set(['body', 'head'].filter(bare).map((zone) => thrusts.find((name) => MOVES[name].zones.includes(zone))).filter(Boolean));
  for (const thrust of angledFor) {
    for (const side of [1, -1]) {
      const angled = `${thrust}${side > 0 ? 'Plus' : 'Minus'}`;
      MOVES[angled] ??= tapAngled(thrust, MOVES[thrust], side);
      added.push(angled);
    }
  }
  // Only swings, nothing straight in at his body: a jab with the weapon's head, in the hand that swings it.
  const swing = own.find((name) => MOVES[name].path === 'blade' && MOVES[name].mode === 'swing');
  const straight = has().some((spec) => !blowSide(spec) && spec.zones.includes('body') && (spec.mode === 'thrust' || ['straight', 'pushBoth', 'teep'].includes(spec.path)));
  if (swing && !straight && !TAP_SIDES.noJab.has(style.weapon)) {
    const { limb, grip } = MOVES[swing];
    const jab = `tapJab${limb[0] === 'l' ? 'Left' : ''}${grip === 'two' ? 'Two' : ''}`;
    const made = { ...TAP_SIDES.jab, limb, grip };
    if (limb[0] === 'r') Object.assign(made, { twist: -made.twist, from: { ...made.from, hand: tapFlip(made.from.hand) } });
    MOVES[jab] ??= made;
    added.push(jab);
  }
  if (added.length) TAP_MOVES[key] = added;
}

/** Every blow the player can tap with a style: its own attacks and the ones from the other side made for him. */
export const tapAttacks = (styleKey) => [...Object.keys(STYLES[styleKey]?.attacks ?? {}), ...(TAP_MOVES[styleKey] ?? [])];

// A thrust with a weapon laid at the body (zones body then head) may be laid lower, at the thigh: the point under the
// skirts of a breastplate, a dō's kusazuri or a coat's hem, where the armour stops (the thigh and the groin under the tassets
// and the haidate; Talhoffer's and the Japanese spear's low thrusts at an armoured man). Where it goes is the AI's (aimZone:
// a small base share, more against a kit the point does not go through above), or the player's tap. (Not an art, laid at
// its own place; not a tap of another side's, nor a thrust laid first at the head: the high thrust, the finisher.)
for (const spec of Object.values(MOVES)) {
  const atBody = spec.mode === 'thrust' && spec.reach === 'weapon' && !spec.art && !spec.tapName && spec.zones?.length === 2 && spec.zones[0] === 'body' && spec.zones[1] === 'head';
  if (atBody) spec.zones = [...spec.zones, 'legs'];
}
