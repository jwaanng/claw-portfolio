// Words that can't be sent to the guest book. Checked when a note is sent and again
// before any note is shown, so nothing slips through from another client.
const LEET = { 0: 'o', 1: 'i', '!': 'i', '|': 'i', 3: 'e', 4: 'a', '@': 'a', 5: 's', $: 's', 6: 'g', 7: 't', '+': 't', 8: 'b', 9: 'g' };
// letters from other alphabets that look like English ones (Cyrillic, Greek...)
const LOOK = { а: 'a', е: 'e', ё: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ї: 'i', ј: 'j', к: 'k', м: 'm',
  т: 't', н: 'h', в: 'b', ѕ: 's', ԁ: 'd', ɡ: 'g', ı: 'i', ο: 'o', α: 'a', ι: 'i', κ: 'k', ν: 'v', τ: 't', ρ: 'p', ε: 'e', υ: 'u' };
const two = (w) => w.replace(/(.)\1{2,}/g, '$1$1');
const one = (w) => w.replace(/(.)\1+/g, '$1');

// matched anywhere inside a word
const STRONG = ['fuck', 'fuk', 'fck', 'fvck', 'phuck', 'shit', 'sh1t', 'cunt', 'bitch', 'biatch', 'whore', 'slut',
  'nigger', 'nigga', 'niggr', 'faggot', 'retard', 'porn', 'pussy', 'penis', 'vagina', 'dildo', 'jerkoff', 'wank',
  'twat', 'bastard', 'asshole', 'motherf', 'cocksuck', 'blowjob', 'handjob', 'boner', 'horny', 'orgasm',
  'asshat', 'assface', 'asswipe', 'dickhead', 'dickface', 'douche', 'fatass', 'scumbag', 'masturbat', 'nazi',
  'hitler', 'kike', 'tranny', 'molest', 'pedophil', 'paedo', 'whitepower', 'heilhitler', 'fuggin', 'caonima', 'tamade',
  'shibal', 'ssibal'];
// matched only as whole words (so "class" and "therapist" are fine)
const WORDS = ['ass', 'arse', 'asses', 'dick', 'dicks', 'cock', 'cocks', 'tit', 'tits', 'titty', 'titties', 'boob',
  'boobs', 'cum', 'sex', 'hoe', 'hoes', 'fag', 'fags', 'kys', 'spic', 'chink', 'dyke', 'rape', 'raped', 'rapes',
  'raping', 'rapist', 'pedo', 'nude', 'nudes', 'stfu', 'gtfo', 'wtf', 'crap', 'piss', 'dumbass', 'jackass',
  'dipshit', 'damn', 'sb', 'nmsl', 'cnm', 'tmd', 'nmb', 'wsnd', 'sexy', 'sibal', 'kkk', 'fuq', 'fuk'];
// Chinese, matched anywhere
const ZH = ['傻逼', '傻b', '傻比', '煞笔', '沙比', '操你', '草你', '肏', '妈的', '他妈', '尼玛', '你妈', '草泥马', '去死',
  '贱人', '婊子', '滚蛋', '狗日', '屌', '鸡巴', '废物', '智障', '脑残', '神经病'];
const PHRASE = /kill\s*(your|ur|you|u)\s*self|go\s*die|i\s*hate\s*you/;
// emails and links (spam, or pretending to be a company)
const LINK = /[^\s@]+@[^\s@]+\.[a-z]{2,}|https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|me|gg|xyz|co|ly|ru|cn|tk)\b/;
// names float over the creature's head all day, so they get a few extra checks inside words
const NAME_PARTS = ['cock', 'dick', 'sexy', 'boob', 'tits', 'nigg', 'penis'];
const NAME_OK = ['peacock', 'hitchcock', 'cockatoo', 'cockatiel', 'cockroach', 'woodcock', 'dickens', 'dickinson', 'dickson'];

const S2 = STRONG.map(two);
const S1 = STRONG.filter((b) => one(b) === b);
const W2 = new Set(WORDS.map(two));
const W1 = new Set(WORDS.filter((b) => one(b) === b));

function clean(s) {
  const t = String(s).normalize('NFKC').toLowerCase().replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '');
  return [...t].map((ch) => LOOK[ch] || ch).join('');
}
// every spelling to try: as typed, and with "l" read as "i" (NlGGER)
const spellings = (t) => {
  const a = [...t].map((ch) => LEET[ch] || ch).join('');
  return a.includes('l') ? [a, a.replace(/l/g, 'i')] : [a];
};

function hits(t) {
  const toks = t.split(/[^a-z]+/).filter(Boolean);
  // letters typed apart ("f u c k", "f.u.c.k") get joined back up
  let run = '';
  const joined = [];
  for (const w of toks) {
    if (w.length === 1) run += w;
    else {
      if (run.length > 2) joined.push(run);
      run = '';
    }
  }
  if (run.length > 2) joined.push(run);
  return toks.concat(joined).some((w) => {
    const a = two(w);
    const b = one(w);
    return W2.has(a) || W1.has(b) || S2.some((x) => a.includes(x)) || S1.some((x) => b.includes(x));
  });
}

export function isBad(s) {
  const t = clean(s);
  if (ZH.some((w) => t.includes(w)) || PHRASE.test(t) || LINK.test(t)) return true;
  return spellings(t).some(hits);
}

// stricter check for creature names
export function isBadName(s) {
  if (isBad(s)) return true;
  return spellings(clean(s)).some((t) => {
    const w = t.replace(/[^a-z]/g, '');
    let rest = w;
    NAME_OK.forEach((ok) => { rest = rest.split(ok).join(''); });
    return NAME_PARTS.some((x) => rest.includes(x));
  });
}
