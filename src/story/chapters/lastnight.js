// The interlude before chapter 3, "The Last Night" (最后一夜): the night before the Ming army came up to Pyongyang, about the fifth of
// the first month of 1593, played as a civilian of the town (the stage levelmode/stages/pyongyang-night.js; story/interlude.js plays it).
// The father is a yangban the occupiers made keep their rice ledgers, and he has written down what he knows of their stores and their
// guns; the daughter is twenty-two and unmarried (the cast's: levelmode/presets.js pyDaughter). The sack of the night before has left
// the town burnt; at midnight a patrol stands at their door, and one of them runs out screaming to draw it off. The player is the other. Written lightly: what is said is what happened, not what it
// meant. The ending is the record's own irony: the city fell to the cannon on the eighth whatever anyone knew (03-pyongyang.js), and
// the paper is the kind of thing an army's files are full of. Chen Er is the story's hero (family.js STORY_HERO); he cannot read
// (01-suppression.js: his own name only). The names of the two are not given: nobody wrote them down.
export const INTERLUDE_LAST_NIGHT = {
  id: 'lastNight', before: 3, year: 1593,
  // The stage it is played on (levelmode/stages.js).
  stage: 'pyongyangNight',
  // Who can be played (each choice's `who`): their preset (levelmode/presets.js), and the held man of the stage who runs out into the dark
  // when they are (the other one: the stage's decoy spawns, levelmode/stages/pyongyang-night.js).
  cast: { father: { preset: 'pyFather', decoy: 'decoyDaughter' }, daughter: { preset: 'pyDaughter', decoy: 'decoyFather' } },
  title: { zh: '最后一夜', en: 'The Last Night' },
  kicker: { zh: '插曲 · 平壤 · 万历二十一年正月', en: 'Interlude · Pyongyang · February 1593' },
  // The opening card, one paragraph to each beat.
  lore: [
    {
      zh: '倭兵占了平壤半年。明军的大队离城只剩一天的路。昨天夜里，守城的武士拿着火把和刀走遍了城南的街巷，他们不想身后留下活人。',
      en: 'The Japanese had held Pyongyang for half a year. The main Ming army was a day\'s march off. Last night the garrison went through the streets of the south town with torches and swords: they wanted no one alive behind them.',
    },
    {
      zh: '他是两班，被逼着替占领军管了半年粮册。他们吃多少粮，城头有几门炮，火药放在哪里，他都知道。他把这些写在了一张纸上。',
      en: 'He was a yangban, made to keep the occupiers\' rice ledgers for half a year. How much they ate, how many guns were on the walls, where the powder was kept: he knew it all. He wrote it down on one sheet of paper.',
    },
    {
      zh: '他的女儿二十二岁，还没出嫁，梳着姑娘的单辫。父女俩四天没吃东西了。半夜，门外站着巡夜的武士。',
      en: 'His daughter was twenty-two, unmarried, her hair still in a single braid. Neither of them had eaten in four days. At midnight there was a patrol at the door.',
    },
  ],
  begin: { zh: '点击开始', en: 'Tap to begin' },
  // The choice: who is played (the stage's player), and so who draws the patrol off. Each with what it costs.
  choice: {
    text: [
      { zh: '只能走一个。另一个得冲到街上去喊，把巡逻的引开。', en: 'Only one of them can get out. The other has to run into the street screaming and draw the patrol away.' },
    ],
    choices: [
      {
        who: 'father',
        label: { zh: '父亲走', en: 'The father goes' },
        note: { zh: '纸上写的东西，他讲得清。他四十九岁，饿得只剩一把骨头。是女儿替他拿的主意。', en: 'He can explain what is on the paper. He is forty-nine and starved to the bone. His daughter makes the choice for him.' },
      },
      {
        who: 'daughter',
        label: { zh: '女儿走', en: 'The daughter goes' },
        note: { zh: '她轻，跑得快，可身上几乎没剩什么肉，这样的冷她未必熬得过。纸上的字她认不全。是父亲把她推出去的。', en: 'She is light and quick, but there is almost nothing left of her, and the cold may be too much. She cannot read all of the paper. Her father sends her.' },
      },
    ],
  },
  // The dark: the other one's flight heard, not seen (the line first, then the screams moving away, then nothing). By who is played.
  decoy: {
    father: [{ zh: '他还没来得及拦，她已经冲出了门。', en: 'Before he could stop her, she was out of the door.' }],
    daughter: [{ zh: '他把纸塞进她手里，从另一边冲了出去。', en: 'He pushed the paper into her hands and ran out the other way.' }],
  },
  // A death anywhere on the night (levelmode/story.js showDeath's words), and the retry from the last hiding place.
  death: { zh: '无人离开平壤。', en: 'No one left Pyongyang.' },
  // The endings, by who is played, then what became of the paper (both), and the closing card.
  endings: {
    father: [
      { zh: '天亮前，他过了冰面，从对岸的芦苇里爬了上去。明军的营火在三里外。他朝着火光走。', en: 'Before dawn he crossed the ice and climbed out through the reeds on the far bank. The fires of the Ming camp were a mile off. He walked toward them.' },
      { zh: '哨上的南兵陈二最先看见他。老人把一张纸塞到他手里，说得又急又快，说的话他一句也听不懂。', en: 'The first to see him was Chen Er, a southern soldier on the picket line. The old man pressed a paper into his hands and talked fast, in words he could not understand.' },
    ],
    daughter: [
      { zh: '她过了冰面，倒在对岸的芦苇里。', en: 'She crossed the ice and fell down in the reeds on the far bank.' },
      { zh: '天刚亮，南兵的一队巡哨在那里找到了她，还有气，手里攥着一张纸。最先蹲下去的是陈二。', en: 'At first light a patrol of the southern foot found her there, still breathing, a paper in her fist. The first to kneel by her was Chen Er.' },
    ],
  },
  paper: [
    { zh: '陈二不识字。他把那张纸看了很久：一行行的字，一串数目，一幅画着记号的城墙。他知道字是给上头的人看的。', en: 'Chen Er could not read. He looked at the paper a long time anyway: columns of characters, rows of numbers, a drawing of the walls with marks on it. He knew writing was for the men above him.' },
    { zh: '他交给了队长。队长交给了百总。百总识字，扫了一眼，说朝鲜人天天递条子，顺手塞进了马鞍袋。', en: 'He gave it to his squad leader. The squad leader gave it to the hundred-commander. The hundred-commander could read. He glanced at it, said the Koreans were always handing in papers, and put it in his saddlebag.' },
    { zh: '第二天一早，明军到了城下。初八，大炮轰开了城墙，城破了。纸上写了什么，没有人问过。', en: 'In the morning the Ming army came up under the walls. On the eighth the cannon broke them, and the city fell. Nobody ever asked what was on the paper.' },
  ],
  closing: [
    { zh: '一粒沙，从沙漠这头被带到了那头。沙漠没有察觉。', en: 'One grain of sand, carried from one side of a desert to the other. The desert did not notice.' },
  ],
  end: { zh: '插曲完 · 最后一夜', en: 'End of the interlude · The Last Night' },
  tap: { zh: '点击', en: 'Tap' },
};
