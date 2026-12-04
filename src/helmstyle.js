// Which design the arena helmets, the samurai war masks and the foot soldiers' helmets are drawn in. Plain (no Three.js).
//
//   #helmets=new|now     the gladiators' helmets (arenaview.js): new (the default), remodelled from the surviving helmets
//                        (helmforms.js), the fine work in baked maps; now, the geometry as it was before, for comparison.
//   #masks=own|now       the war masks of China, the steppe and the sultanates (menpo.js): own, each kit's own (head.maskDesign);
//                        now, the helmet's plain face as it was. (The samurai's menpō has one design, menpo.js.)
//   #kettle=own|now|a|b|c  the helmets drawn in a measured design (helmforms.js HELM_DESIGNS, fitted over the head with their
//                        baked maps): own (the default), each wearer's own design (outfits.js `head.design`: the foot
//                        soldier's kettle hats a, b and c across his designs, the conquistadors' Spanish cabasset); now, every
//                        one as it was drawn before (the round kettle hat, the plain cabasset), for comparison; a, b or c,
//                        every kettle hat in that one (a, the ridged kettle hat, Cleveland 1916.1919; b, the Burgundian war
//                        hat with its sight, Met 04.3.228; c, the German sallet and bevor, Met 29.158.11). A design needs
//                        the detail maps (`#maps=off`, or a crowd's low detail, draws them as before).
//   #knighthelm=own|now|2|5|6  the knights' helmets (knighthelms.js): own (the default), each knight's own (outfits.js
//                        `head.design`: the hounskull bascinet, the sallet and bevor and the close helmet across the knight's
//                        harnesses); now, every one as drawn before, for comparison; 2, 5 or 6, every knight's bascinet and
//                        great helm in that one (2 the hounskull bascinet, 5 the sallet and bevor, 6 the close helmet). A
//                        design needs the detail maps (`#maps=off`, or a crowd, draws them as before).
//   #eyes=dark|glow      the eyes behind a war mask that has a glow of its own (outfits.js `head.eyeGlow`: the demon samurai of
//                        Pyongyang's last night): dark (the default: the game's rule is realism, and no armour lit its
//                        wearer's eyes), or glow, the red eyes of the owner's reference picture, a switch until they choose.
//
// `boxer.helmStyle({ helmets, masks, kettle, knight, eyes })` switches them in a running page and draws the fighters again.

export const HELMET_STYLES = ['new', 'now'];
export const MASK_STYLES = ['own', 'now'];
export const KETTLE_STYLES = ['own', 'now', 'a', 'b', 'c'];
export const KNIGHT_STYLES = ['own', 'now', '2', '5', '6'];
export const EYE_STYLES = ['dark', 'glow'];

/** The styles an address's hash asks for (the first of each list for anything missing or unknown). */
export function helmStyleFrom(hash = '') {
  const read = (key, allowed) => {
    const match = new RegExp(`(?:^|[#&])${key}=([a-z0-9]+)`).exec(hash);
    return match && allowed.includes(match[1]) ? match[1] : allowed[0];
  };
  return { helmets: read('helmets', HELMET_STYLES), masks: read('masks', MASK_STYLES), kettle: read('kettle', KETTLE_STYLES), knight: read('knighthelm', KNIGHT_STYLES), eyes: read('eyes', EYE_STYLES) };
}

/** The styles in force (read once from the address; changed by `setHelmStyle`). */
export const HELM_STYLE = helmStyleFrom(typeof location !== 'undefined' ? location.hash ?? '' : '');

/** Change the styles in force (unknown values are ignored); returns them. */
export function setHelmStyle({ helmets, masks, kettle, knight, eyes } = {}) {
  if (HELMET_STYLES.includes(helmets)) HELM_STYLE.helmets = helmets;
  if (MASK_STYLES.includes(masks)) HELM_STYLE.masks = masks;
  if (KETTLE_STYLES.includes(kettle)) HELM_STYLE.kettle = kettle;
  if (KNIGHT_STYLES.includes(String(knight))) HELM_STYLE.knight = String(knight);
  if (EYE_STYLES.includes(eyes)) HELM_STYLE.eyes = eyes;
  return { ...HELM_STYLE };
}
