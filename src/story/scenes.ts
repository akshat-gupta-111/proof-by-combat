import type { FighterId } from '../sim/types';
import type { PropName } from './props';

/** what a character can do in a scene; the poses are in acts.ts */
export type Act = 'think' | 'point' | 'up' | 'look' | 'read' | 'write' | 'offer' | 'explain' | 'stir' | 'bow' | 'still' | 'refuse' | 'sad' | 'cheer' | 'kneel' | 'hold';
export interface Beat { act: Act; /** the rival acts, not the player's character */ foe: boolean; prop: string }

/**
 * How every chapter is staged: one row per chapter, one beat for each page before the fight and one for after a win.
 * A beat is an act and a thing: `think apple`, or `offer! book` when the rival does it.
 * A thing is a name from props.ts, `board:text` for a blackboard or `:text` for words of light. What is written there must be true and fit the chapter's text.
 * The rows are in the order of the chapters as played.
 */
const S: Record<Exclude<FighterId, 'ravan'>, string> = {
  gupta: `
    look clock | think! clocks | hold! suitcase
    think apple | refuse! apple | offer! book
    explain fall | point! tower | cheer telescope
    up stars | write! leaf | hold! :1 2 3 4 5
    look steamer | look! prism | hold! spectroscope
    read bee | explain! bamboo | hold! book
    look ship | write! circle | point! circle
    look gourd | point! forceps | offer! lotus
    look radium | stir! pot | refuse! radium
    look mountain | still! lotus | bow! lotus
    up bolt | point! mast | hold! bulb
    think medals | explain! symmetry | offer! symmetry
    write! book | think laptop | hold! book
    look clock | point! door | cheer! chair
    look mind | still laptop | offer :?`,
  newton: `
    read suitcase | think moon | bow book
    look laptop | refuse! laptop | write board:F = ma
    look prism | refuse prism | hold! rays
    explain magnet | point! radium | look atom
    explain charges | hold! magnet | look atom
    think letter | write mercury | hold book
    explain fall | explain! symmetry | think symmetry
    up! earth | write :290 | point earth
    write sun | think! mercury | up satellite
    point! apple | up moon | offer apple
    hold needle | refuse! needle | bow knife
    think candle | still! lotus | bow lotus
    write board:π = 3.14159… | offer! paper | think paper
    point chair | think apple | look! chair
    look! mind | still sand | think :?`,
  einstein: `
    write paper | think clocks | write board:E = mc²
    explain! clocks | point clock | up satellite
    think molecule | look! steamer | point! rays
    explain rays | refuse! news | hold medal
    write! circle | read book | up sun
    hold! radium | write board:E = mc² | up mountain
    think chair | explain fall | look apple
    explain board:energy? | think! symmetry | refuse! door
    write! :1 ÷ 0 | think eclipse | refuse eclipse
    think moon | up! eclipse | read news
    explain bulb | hold! knife | look rays
    think candle | still! lotus | explain clock
    write board:G = 8πT | write! book | look book
    think stars | explain! clock | up waves
    look! mind | think books | write paper`,
  galileo: `
    read crown | write scales | hold book
    write letter | explain! laptop | up saturn
    hold lantern | think! lantern | up jupiter
    refuse fall | write ramp | explain board:d = ½gt²
    read letter | offer! car | hold! medal
    point bell | explain! waves | look mast
    up telescope | up jupiter | hold book
    still ship | write! symmetry | look ship
    read board:0 1 2 3 4 5 6 7 8 9 | hold! leaf | refuse book
    kneel book | think ship | write paper
    refuse book | point! gourd | hold pendulum
    sad telescope | still! lotus | think pendulum
    write board:1 4 9 16 … | think! mind | look circle
    up jupiter | explain! stars | look eclipse
    look! mind | up telescope | point jupiter`,
  raman: `
    look door | write strings | hold drum
    think rays | point! laptop | hold spectroscope
    explain! strings | hold drum | think strings
    look steamer | hold prism | write letter
    look ship | think! drop | hold drop
    hold crystal | explain! symmetry | point rays
    explain rays | think! atom | cheer rays
    up! jupiter | think sun | look rock
    read! bee | look feather | explain feather
    look suitcase | bow! medals | hold medal
    look! knife | explain rays | hold! knife
    think strings | still! :Om | explain strings
    look! book | hold spectroscope | bow! medal
    explain rays | look! stars | think sun
    look! mind | think steamer | hold prism`,
  archimedes: `
    think crown | hold crown | explain drop
    write circle | point! laptop | refuse circle
    read! books | think! scales | write scales
    write circle | think! circle | hold :22/7
    read! book | explain! prism | look xray
    hold crown | stir! scales | hold! :226
    point lever | explain ship | write board:force × distance
    hold scales | think! symmetry | look stone
    hold sphere | write! sphere | look sphere
    look ship | refuse mirrors | sad circle
    explain screw | hold! forceps | look bone
    think circle | still! lotus | think circle
    write circle | offer! paper | look circle
    hold sand | explain! stars | think sand
    write sand | look! mind | write :10⁶³`,
  curie: `
    refuse door | read books | hold book
    offer paper | cheer! laptop | hold radium
    explain! earth | point ore | think earth
    look ore | stir pot | hold radium
    explain! lever | stir pot | look pot
    hold! xray | think rays | sad radium
    hold medal | read letter | hold medals
    look chair | refuse! door | explain chair
    explain! hourglass | hold radium | look clock
    stir xray | point car | look car
    explain! bee | think ore | hold radium
    read chairs | still! lotus | read chairs
    look suitcase | look! ship | hold book
    look radium | explain! sun | think hourglass
    look! mind | point atom | hold atom`,
  tesla: `
    think motor | write motor | hold coin
    explain phone | still! phone | point waves
    look! mirrors | explain news | refuse news
    explain waves | refuse! news | cheer bulb
    look! ore | up bolt | hold! radium
    explain waves | think! symmetry | point waves
    look mast | up bolt | read camera
    explain earth | write! earth | up bolt
    hold! wheel | think sun | look wheel
    point mast | sad mast | look mast
    explain bolt | hold! needle | look! heart
    offer suitcase | explain! lotus | think board:E = mc²
    think motor | write! book | read books
    look bolt | explain! stars | up mountain
    point boat | look! mind | think gears`,
  noether: `
    think door | write paper | refuse paper
    explain symmetry | write! laptop | hold steps
    explain! ramp | think pendulum | look pendulum
    refuse door | explain chair | cheer coin
    look molecule | hold! rays | explain molecule
    explain! waves | think bulb | look charges
    think! board:energy? | write symmetry | bow! letter
    write! stone | think steps | explain steps
    write! :n² | think crystal | write books
    sad door | hold suitcase | bow! news
    explain! class | explain tree | hold! book
    still! lotus | write symmetry | offer bread
    look door | look! grave | cheer medal
    explain symmetry | refuse! symmetry | offer! book
    look! mind | think symmetry | explain symmetry`,
  aryabhata: `
    write leaf | write circle | hold :3.1416
    write :1 10 100 | point! laptop | explain board:101 = 5
    up moon | think! moon | up satellite
    write dome | hold leaf | explain board:jya → jiba → sinus
    explain sun | stir! scales | up stars
    explain clock | point! waves | hold hourglass
    look ship | explain earth | up stars
    write board:1 + 8 + 27 + 64 | think! crystal | explain :100 = 10²
    offer leaf | read! sphere | bow! sphere
    refuse eclipse | explain eclipse | up eclipse
    up stars | hold! heart | read leaf
    still! leaf | write :4,320,000 | bow! books
    write leaf | write! paper | look! letter
    up stars | explain! earth | up satellite
    look! mind | point earth | look ship`,
  bhaskara: `
    write book | look bowl | read bee
    explain board:? | point! laptop | offer book
    still gears | up! telescope | up jupiter
    write wheel | refuse wheel | look wheel
    look bamboo | think! bamboo | hold :12
    read bee | think! scales | explain :15
    write board:61x² + 1 = y² | explain circle | hold :1,766,319,049
    look bowl | point! waves | hold clock
    write board:3 × 3 = 9 | think! symmetry | explain :±3
    up jupiter | write :1 ÷ 0 | hold apple
    hold! jar | write board:2⁶ − 1 | explain :63
    still! lotus | explain clock | up stars
    read! news | write circle | offer :1766319049
    look wheel | explain! stars | think wheel
    look! mind | read lotus | offer book`,
  sushruta: `
    explain gourd | refuse books | point gourd
    look! laptop | point! screens | hold! forceps
    explain bone | point! charges | look bone
    offer leaf | hold needle | look! news
    hold! heart | refuse heart | bow! heart
    look smoke | point! rays | explain smoke
    explain :107 | still! lotus | refuse knife
    look ant | hold! claw | hold ant
    explain forceps | think! gears | hold needle
    hold forceps | offer needle | look forceps
    explain leaf | up! sun | think tree
    hold bone | write! bone | explain :206
    look! suitcase | explain book | read paper
    look knife | think knife | point! screens
    look! mind | hold needle | refuse books`,
  patanjali: `
    still lotus | explain leaf | offer leaf
    explain leaf | look! screens | still candle
    explain! clock | still hourglass | think clock
    explain steps | offer lotus | still mountain
    up telescope | hold! telescope | think! books
    still stone | explain! scales | bow scales
    still candle | hold! drum | explain :1 2 3 4
    still lotus | stir! pot | offer paper
    think! motor | still candle | up mountain
    still candle | think! clocks | offer books
    offer heart | sad! door | bow! heart
    explain! board:+ − × ÷ | explain steps | offer steps
    bow! lotus | still lotus | look! book
    look! stars | still mountain | point! mind
    look! mind | still lotus | still candle`,
  hawking: `
    think clock | look paper | cheer medal
    look laptop | think! laptop | offer screens
    up jupiter | point! telescope | look! door
    explain stars | refuse sun | hold paper
    look! radium | up stars | think medal
    point! sphere | explain board:T = ħc³/8πGMk | look grave
    look steamer | point! motor | offer book
    think book | explain! symmetry | offer book
    look! spectroscope | look sun | up stars
    look apple | point ship | cheer stars
    explain! wheel | explain earth | point earth
    read! leaf | refuse board:x² + y² | offer board:E = mc²
    think! medal | look stars | look! book
    look sphere | still! lotus | think mind
    explain screens | look! mind | up stars`,
  ramanujan: `
    read book | write book | refuse medal
    write! earth | write :12  24  60 | point satellite
    think! circle | write board:1 + 2 + 3 + … | think letter
    write letter | refuse! letter | cheer letter
    look! ship | look steamer | hold book
    look! circle | write circle | point circle
    look ship | point! symmetry | write board:p(200)
    look chair | look! radium | cheer candle
    write book | think! motor | read books
    look car | think! laptop | write board:1³ + 12³ = 1729
    write! leaf | write board:1 + 1/(1 + …) | hold letter
    look bowl | point! bowl | bow! book
    bow candle | still! lotus | bow lotus
    write letter | explain! stars | hold book
    look! mind | write book | think :?`,
};
const parse = (rows: string): Beat[][] => rows.trim().split('\n').map((r) => r.split('|').map((b) => { const [, act, foe, prop] = /^\s*(\w+)(!?)\s+(.+?)\s*$/.exec(b)!; return { act: act as Act, foe: !!foe, prop }; }));
const done = new Map<FighterId, Beat[][]>();
export function scenesOf(id: FighterId): Beat[][] { let r = done.get(id); if (!r) { r = id === 'ravan' ? [] : parse(S[id]); done.set(id, r); } return r; }
export type { PropName };
