// Battle Mode's branches: the battles of SCENARIOS grouped by the war they were fought in, so the list opens on a handful of wars
// and each war on its battles (menu.js levels). In order of their first battle, the modern and sporting fights last; the battles
// within a branch by date. Each branch: its key, title and years ({ en, zh }), a line about it, its battles (SCENARIOS keys) and its
// emblems (faction keys of emblems.js, the two sides as a rule; 'region:<key>' for a region's), and a `poster` (a battlethumbs.js
// key) for when none of its battles has one yet. A battle in no branch, as one added later, falls into "Other battles" at the end, so it is never lost from the list.

import { SCENARIOS } from './scenarios.js';

export const BATTLE_BRANCHES = [
  {
    key: 'rome', title: { en: 'Rome and its enemies', zh: '罗马与其敌' }, years: { en: '53 BC – 451', zh: '前53年 – 451年' },
    blurb: { en: 'The legions against the Parthian horse archers and the Huns, and against Han crossbowmen in a what-if.', zh: '罗马军团对帕提亚骑射手与匈人，还有一场假想战：对大汉弩手。' },
    battles: ['carrhae', 'catalaunian', 'legion'], emblems: ['romans', 'parthians'],
  },
  {
    key: 'xiongnu', title: { en: 'Han and the Xiongnu', zh: '汉与匈奴' }, years: { en: '119 BC', zh: '前119年' },
    blurb: { en: 'Wei Qing and Huo Qubing carry the war north of the Gobi.', zh: '卫青、霍去病把战火烧到漠北。' },
    battles: ['mobei'], emblems: ['han', 'xiongnu'],
  },
  {
    key: 'crusades', title: { en: 'The Crusades and the Order of St John', zh: '十字军与圣约翰骑士团' }, years: { en: '1187 – 1565', zh: '1187年 – 1565年' },
    blurb: { en: 'Saladin\'s horse round the thirsting Franks at Hattin, and the knights of the Order holding the breach at Malta.', zh: '哈丁，萨拉丁的骑兵围住干渴的法兰克人；马耳他，骑士团守住城墙缺口。' },
    battles: ['hattin', 'malta'], emblems: ['orders', 'ayyubids'],
  },
  {
    key: 'mongols', title: { en: 'The Mongol wars', zh: '蒙古征战' }, years: { en: '1241 – 1449', zh: '1241年 – 1449年' },
    blurb: { en: 'The Mongols ride over Hungary\'s knights, are stopped by the Mamluks in Palestine, and two centuries on Esen\'s Oirats take a Ming emperor.', zh: '蒙古人踏平匈牙利的骑士，在巴勒斯坦被马穆鲁克挡住；两百年后，也先的瓦剌又俘虏了一位明朝皇帝。' },
    battles: ['mohi', 'ainJalut', 'tumu'], emblems: ['mongols', 'ming'], poster: 'map-field',
  },
  {
    key: 'europe', title: { en: 'Late medieval Europe', zh: '中世纪晚期的欧洲' }, years: { en: '1351 – 1525', zh: '1351年 – 1525年' },
    blurb: { en: 'Thirty knights a side, peasants, longbowmen, the first arquebus volleys, the knights of Rhodes and a king taken at Pavia.', zh: '三十对三十的骑士、农民起义、长弓手、最早的火绳枪齐射、罗得岛的骑士，还有在帕维亚被俘的国王。' },
    battles: ['thirty', 'rebellion', 'agincourt', 'cerignola', 'rhodes', 'pavia'], emblems: ['england', 'france'],
  },
  {
    key: 'americas', title: { en: 'The conquest of the Americas', zh: '征服美洲' }, years: { en: '1520 – 1532', zh: '1520年 – 1532年' },
    blurb: { en: 'Cortés\'s survivors against the Mexica army at Otumba; Pizarro\'s few against the Inca\'s thousands in a town square.', zh: '科尔特斯的残部在奥通巴迎战墨西加大军；皮萨罗的一小队人，在广场上对印加的千军。' },
    battles: ['otumba', 'cajamarca'], emblems: ['spain', 'inca'],
  },
  {
    key: 'wokou', title: { en: 'The wokou wars', zh: '抗倭' }, years: { en: '1554 – 1561', zh: '1554年 – 1561年' },
    blurb: { en: 'Pirate bands raid the coast of the Ming until Qi Jiguang drills an army to beat them.', zh: '倭寇劫掠明朝沿海，直到戚继光练出一支打得赢他们的兵。' },
    battles: ['wokou', 'qiJiguang'], emblems: ['ming', 'japanese'],
  },
  {
    key: 'japan', title: { en: 'Japan\'s wars', zh: '日本的战争' }, years: { en: '1575 – 1877', zh: '1575年 – 1877年' },
    blurb: { en: 'The guns at Nagashino, Hideyoshi\'s armies in Korea, the battle that settled who would rule Japan, the rōnin\'s night raid, and the last samurai charge.', zh: '长篠的铁炮，秀吉的大军在朝鲜，决定谁统治日本的那一战，浪人的夜袭，还有武士最后的冲锋。' },
    battles: ['nagashino', 'pyongyang', 'byeokjegwan', 'sekigahara', 'ronin47', 'shiroyama'], emblems: ['japanese', 'ming'],
  },
  {
    key: 'ming', title: { en: 'The fall of the Ming', zh: '明之亡' }, years: { en: '1619 – 1661', zh: '1619年 – 1661年' },
    blurb: { en: 'The Jurchen break the Ming in Liaodong; the Ming loyalists fight on to Nanjing and Formosa.', zh: '女真在辽东击溃明军；明朝遗臣一路打到南京与台湾。' },
    battles: ['sarhu', 'nanjing', 'zeelandia'], emblems: ['jurchen', 'ming'],
  },
  {
    key: 'opium', title: { en: 'The Opium War', zh: '鸦片战争' }, years: { en: '1841', zh: '1841年' },
    blurb: { en: 'The Company\'s guns at Canton, and the villagers who turned out at Sanyuanli.', zh: '东印度公司的炮在广州，和在三元里聚起来的乡民。' },
    battles: ['canton', 'sanyuanli'], emblems: ['britain', 'jurchen'], poster: 'map-sengoku',
  },
  {
    key: 'modern', title: { en: 'Modern and sport', zh: '现代与竞技' }, years: { en: 'Today', zh: '当代' },
    blurb: { en: 'A fight on the docks, a night on the subway and a night in the ring.', zh: '码头一架、地铁一夜、擂台一夜。' },
    battles: ['port', 'subway', 'pride'], emblems: ['law', 'ring'],
  },
];

/** The branch of the battles in no other branch (one added to SCENARIOS and not yet placed). */
export const OTHER_BRANCH = {
  key: 'other', title: { en: 'Other battles', zh: '其他战役' }, years: null,
  blurb: { en: 'Battles not yet filed under a war.', zh: '还没归到哪场战争下的战役。' },
  battles: [], emblems: ['region:nonHistorical'],
};

/** The branches as shown: each with only the battles SCENARIOS has, the empty ones left out, and "Other battles" last if any are left over. */
export function battleBranches(scenarios = SCENARIOS) {
  const placed = new Set(BATTLE_BRANCHES.flatMap((branch) => branch.battles));
  const shown = BATTLE_BRANCHES.map((branch) => ({ ...branch, battles: branch.battles.filter((key) => scenarios[key]) })).filter((branch) => branch.battles.length);
  const left = Object.keys(scenarios).filter((key) => !placed.has(key));
  return left.length ? [...shown, { ...OTHER_BRANCH, battles: left }] : shown;
}
