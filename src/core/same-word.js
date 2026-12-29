// Is this word already in his vocabulary? "switched on" is "to switch on", but "run out" and "run in" are not the same.
// The vault has the same rule (domain/same_word.py), and both are tested with the same table.

/** Each verb and its other forms, when they are not regular. */
const IRREGULAR = Object.fromEntries(
  (
    'be is are was were been;bear bore borne;beat beaten;become became;begin began begun;bite bit bitten;' +
    'blow blew blown;break broke broken;bring brought;build built;burn burnt;buy bought;catch caught;' +
    'choose chose chosen;come came;deal dealt;do does did done;draw drew drawn;drink drank drunk;' +
    'drive drove driven;eat ate eaten;fall fell fallen;feed fed;feel felt;fight fought;find found;' +
    'fly flew flown;forget forgot forgotten;get got gotten;give gave given;go goes went gone;grow grew grown;' +
    'hang hung;have has had;hear heard;hide hid hidden;hold held;keep kept;know knew known;lead led;' +
    'leave left;lend lent;lie lay lain;lose lost;make made;mean meant;meet met;pay paid;ride rode ridden;' +
    'ring rang rung;rise rose risen;run ran;say said;see saw seen;sell sold;send sent;shake shook shaken;' +
    'shine shone;shoot shot;show shown;sing sang sung;sink sank sunk;sit sat;sleep slept;slide slid;' +
    'speak spoke spoken;speed sped;spend spent;spin spun;stand stood;steal stole stolen;stick stuck;' +
    'strike struck;swear swore sworn;swim swam swum;take took taken;teach taught;tear tore torn;tell told;' +
    'think thought;throw threw thrown;wake woke woken;wear wore worn;win won;write wrote written'
  )
    .split(';')
    .map((line) => line.split(' '))
    .flatMap(([verb, ...forms]) => forms.map((form) => [form, verb])),
);

const OPENING = new Set(['to', 'a', 'an', 'the']);
/** "to turn down" and "to turn something down" are the same. */
const SOMEBODY = new Set(['something', 'someone', 'somebody', 'sth', 'sb']);
const OWNER = new Set(['your', 'my', 'his', 'her', 'its', 'our', 'their', "one's"].concat(["someone's", "somebody's"]));
const SELF = new Set(['yourself', 'myself', 'himself', 'herself', 'itself', 'ourselves', 'themselves']);

function readWords(item) {
  const text = item
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/\(.*?\)/g, ' ')
    .split(/\s+/)
    .map((word) => (word.split('-').length > 2 ? word.replaceAll('-', ' ') : word)) // down-to-earth
    .join(' ');
  let words = text
    .replace(/[^\p{L}\p{N}_' -]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  while (words.length > 1 && OPENING.has(words[0])) words = words.slice(1);
  if (words.length > 2 && words[0] === 'be') words = words.slice(1); // "to be under the weather"
  const kept = words.filter((word) => !SOMEBODY.has(word));
  return (kept.length ? kept : words).map((word) => (OWNER.has(word) ? "one's" : SELF.has(word) ? 'oneself' : word));
}

const known = new Map();

function wordsOf(item) {
  if (!known.has(item)) known.set(item, readWords(item));
  return known.get(item);
}

/** What the verb can be without its ending: "stopped" can be "stop" or "stopp". */
function basesOf(word) {
  const bases = new Set([word, IRREGULAR[word] || word]);
  if (/(ies|ied)$/.test(word) && word.length > 4) bases.add(word.replace(/(ies|ied)$/, 'y'));
  for (const ending of ['s', 'es', 'ed', 'd', 'ing']) {
    const stem = word.endsWith(ending) ? word.slice(0, -ending.length) : '';
    if (stem.length < 2) continue;
    bases.add(stem);
    if (ending === 'ing') bases.add(`${stem}e`);
    if (['ed', 'ing'].includes(ending) && stem.length > 2 && stem.at(-1) === stem.at(-2)) bases.add(stem.slice(0, -1));
  }
  return bases;
}

/** true for "to suspect", false for "a suspect", and null if it does not say it. */
function isVerb(item) {
  const first = item.toLowerCase().split(' ')[0];
  return first === 'to' ? true : OPENING.has(first) ? false : null;
}

/** Two ways to write the same item. A verb with another particle is another verb. */
export function isSameWord(one, other) {
  const [mine, his] = [wordsOf(one), wordsOf(other)];
  if (mine.length !== his.length || mine.slice(1).join(' ') !== his.slice(1).join(' ')) return false;
  const verbs = [isVerb(one), isVerb(other)];
  if (verbs.includes(true) && verbs.includes(false)) return false;
  if (mine[0] === his[0]) return true;
  if (mine.length === 1) return false; // alone it has to be the same: "customs" is not "custom"
  const bases = basesOf(his[0]);
  return [...basesOf(mine[0])].some((base) => bases.has(base));
}
