// Theme vocabulary: maps messy free-metadata subjects (Open Library) and award categories (Wikidata)
// onto a small set of human-readable themes. Rules are regexes over lowercased subject strings.
// Generic tags ("Fiction", "American literature") are deliberately not themes: they say nothing about taste.
export const THEMES = {
  // Genre
  'sci-fi':            { label: 'Science fiction', re: /science.?fiction|ciencia.?ficci|space opera|androids|robots|extraterrestrial|life on other planets|time travel|cloning|genetic engineering|human-alien|interplanetary/ },
  'space-opera':       { label: 'Space opera', re: /space opera|interstellar|galactic|space warfare|space ships|spaceships|space colonies/ },
  'hard-sf':           { label: 'Hard SF', re: /hard science fiction|physicists|astrophysic|space exploration|mars \(planet\)|astronauts|orbital|first contact/ },
  'ai-tech':           { label: 'AI and technology', re: /artificial intelligence|virtual reality|androids|robots|computers|cyberpunk/ },
  'fantasy':           { label: 'Fantasy', re: /fantasy|fantas[ií]a|magic|wizards|dragons|witches|sorcery|fanstasy/ },
  'epic-fantasy':      { label: 'Epic fantasy', re: /fantasy, epic|epic fantasy|high fantasy|fantasy \/ epic|imaginary wars/ },
  'myth-retelling':    { label: 'Myth retellings', re: /mytholog|retelling|trojan war|achilles|greek gods|gods and goddesses/ },
  'dystopian':         { label: 'Dystopian / apocalyptic', re: /dystop|end of the world|post-apocalyp|apocalyp|totalitarian/ },
  'romance':           { label: 'Romance', re: /romance|love stories|rom[aá]ntic|enemies to lovers/ },
  'sports-romance':    { label: 'Sports romance', re: /sports romance|hockey/ },
  'literary':          { label: 'Literary fiction', re: /literary fiction|fiction \/ literary|psychological fiction|fiction, psychological|man booker|booker prize/ },
  'historical':        { label: 'Historical', soft: true, re: /historical|fiction, historical|historischer|nineteen|eighteenth century|world war|1939-1945|ancient/ },
  'mystery-thriller':  { label: 'Mystery / thriller', re: /mystery|detective|thriller|murder/ },
  'horror':            { label: 'Horror', re: /horror/ },
  'satire-humor':      { label: 'Satire / humour', re: /satire|humou?r/ },
  'campus':            { label: 'Campus / academia', re: /college students|universit|boarding school|classicists|students/ },
  'war-military':      { label: 'War and military', soft: true, re: /war stories|war fiction|fiction, war|military|soldiers|world war|imaginary wars|trojan war/ },
  'young-adult':       { label: 'Young adult', re: /young adult|juvenile|children's fiction|teenagers/ },
  'nonfiction':        { label: 'Nonfiction', re: /^nonfiction$|non-fiction|^biography|autobiography|essays|sociology|business & economics/ },
  'cn-fantasy':        { label: 'Chinese fantasy (danmei / xianxia)', re: /danmei|wuxia|xianxia|cultivation|chinese fantasy/ },
  // Representation
  'lgbtq':             { label: 'LGBTQ+', re: /lgbt|lgtbi|queer|\bgay\b|lesbian|homosexual|bisexual|transgender|m m romance|gender identity/ },
  'mlm':               { label: 'Gay / MLM lead', re: /gay men|gay male|gay love|m m romance|gay fiction|gay teenagers|fiction, gay|lgbtq\+, gay|homosexuality in fiction|male homosexual/ },
  'wlw':               { label: 'Lesbian / WLW lead', re: /lesbian|sapphic|wlw/ },
  'gender':            { label: 'Gender and identity', re: /transgender|gender identity|nonbinary|sex role|androgyn/ },
  'black-lives':       { label: 'Black characters / authors', re: /african american|black & asian|jamaican|black people/ },
  'east-asian':        { label: 'East Asian setting or culture', re: /chinese|\bchina\b|japan|korea|\bgeisha|asian american/ },
  'migration':         { label: 'Immigration and refugees', soft: true, re: /immigra|emigration|refugee|multicultural/ },
  // Setting / shape
  'contemporary':      { label: 'Contemporary setting', soft: true, re: /^contemporary$|romance, contemporary|contemporary women|contemporary romance|twenty-first century|21st century/ },
  'coming-of-age':     { label: 'Coming of age', soft: true, re: /coming of age|bildungsroman|first loves/ },
  'family':            { label: 'Family stories', soft: true, re: /mothers and daughters|fathers and sons|family sagas|fiction, family life|domestic fiction/ },
  'friendship':        { label: 'Friendship', soft: true, re: /friendship/ },
  // Recognition
  'bestseller':        { label: 'NYT bestseller', soft: true, re: /new york times bestseller|nyt:/ },
};

// Award tags: Open Library subject forms ("Hugo Award Winner", "award:hugo_award=novel") + Wikidata prizes.
const OL_AWARD = [[/hugo/, 'Hugo'], [/nebula/, 'Nebula'], [/booker/, 'Booker'], [/lambda/, 'Lambda Literary'],
  [/stonewall/, 'Stonewall Book'], [/pulitzer/, 'Pulitzer Fiction'], [/locus/, 'Locus'], [/clarke/, 'Arthur C. Clarke'], [/tiptree|otherwise award/, 'Otherwise (Tiptree)']];
const GENRE_PRIZES = new Set(['Hugo', 'Nebula', 'Locus', 'Locus SF', 'Locus Fantasy', 'Arthur C. Clarke', 'Campbell Memorial', 'Philip K. Dick', 'BSFA', 'Kitschies']);
const LITERARY_PRIZES = new Set(['Booker', 'Pulitzer Fiction', "Women's Prize", 'National Book Award', 'Dublin Literary']);
const QUEER_PRIZES = new Set(['Lambda Literary', 'Stonewall Book', 'Otherwise (Tiptree)', 'Ferro-Grumley', 'Spectrum']);

export const AWARD_THEMES = {
  'award-winner': 'Award winner', 'genre-award': 'SF/F award winner or finalist',
  'literary-award': 'Literary prize winner or finalist', 'queer-award': 'LGBTQ book prize winner or finalist',
};
// Soft themes describe setting/shape rather than taste; OL applies them loosely, so they count half.
export const SOFT = new Set(Object.entries(THEMES).filter(([, v]) => v.soft).map(([k]) => k));
export const LABELS = { ...Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, v.label])), ...AWARD_THEMES };

// Returns { themes: Map(theme -> [evidence strings]), awards: [...] }
export function tag({ subjects = [], awards = [], firstYear = null }) {
  const themes = new Map();
  const add = (t, why) => { if (!themes.has(t)) themes.set(t, []); if (themes.get(t).length < 3) themes.get(t).push(why); };
  for (const raw of subjects) {
    const s = raw.toLowerCase();
    for (const [t, { re }] of Object.entries(THEMES)) if (re.test(s)) add(t, raw);
  }
  const prizes = [...awards];
  for (const raw of subjects) {
    const s = raw.toLowerCase();
    if (!/award|prize|winner/.test(s)) continue;
    for (const [re, prize] of OL_AWARD) if (re.test(s)) prizes.push({ prize, result: 'won', source: 'openlibrary' });
  }
  for (const a of prizes) {
    const why = `${a.prize} ${a.result}${a.category ? ` (${a.category.replace(/^Lambda Literary Award for /, '')})` : ''}`;
    if (a.result === 'won') add('award-winner', why);
    if (GENRE_PRIZES.has(a.prize)) add('genre-award', why);
    if (LITERARY_PRIZES.has(a.prize)) add('literary-award', why);
    if (QUEER_PRIZES.has(a.prize)) { add('queer-award', why); add('lgbtq', why); }
    const c = (a.category ?? '').toLowerCase();
    if (/\bgay\b/.test(c)) add('mlm', why);
    if (/lesbian/.test(c)) add('wlw', why);
    if (/transgender/.test(c)) add('gender', why);
    if (/science fiction|sf|fantasy/.test(c)) add(/fantasy/.test(c) ? 'fantasy' : 'sci-fi', why);
  }
  // A gay/lesbian lead implies the broader LGBTQ+ theme.
  if (themes.has('mlm') || themes.has('wlw')) add('lgbtq', 'implied by lead');
  // Romance tags on a book that is mainly SF/fantasy/literary are often just "has a love story"; keep them.
  return { themes, awards: prizes };
}
