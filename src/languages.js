import {readFileSync} from 'node:fs';

// Real interface text: [English, translation] pairs, sorted by English length.
const phrases = JSON.parse(readFileSync(new URL('./phrases.json', import.meta.url), 'utf8'));

export const languages = {
  ar: {name: 'Arabic', rtl: true},
  bn: {name: 'Bangla'},
  de: {name: 'German'},
  es: {name: 'Spanish'},
  fr: {name: 'French'},
  he: {name: 'Hebrew', rtl: true},
  hi: {name: 'Hindi'},
  ja: {name: 'Japanese', joiner: ''},
  ko: {name: 'Korean'},
  pl: {name: 'Polish'},
  ru: {name: 'Russian'},
  th: {name: 'Thai'},
  vi: {name: 'Vietnamese'},
};

const LONG = 40;

function hash(text) {
  let h = 7;
  for (const c of text) h = (h * 31 + c.codePointAt(0)) >>> 0;
  return h;
}

/**
 * Stand-in for `text` in `lang`. It is not a translation: apart from exact matches such as
 * "Sign in", it is a real phrase that was about as long as `text` in English.
 */
export function standIn(text, lang) {
  const [, before, core, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return before + (core.length > LONG ? longText(core, lang) : shortText(core, lang)) + after;
}

function shortText(text, lang) {
  const list = phrases[lang];
  const exact = list.find(([en]) => en.toLowerCase() === text.toLowerCase());
  if (exact) return exact[1];
  // Of the 7 phrases closest in length, use one of the middle 3, so the result is typical
  // for the language and not its worst case.
  const near = list
    .map(pair => [Math.abs(pair[0].length - text.length), pair[1]])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 7)
    .sort((a, b) => a[1].length - b[1].length);
  return near[2 + (hash(text) % 3)][1];
}

function longText(text, lang) {
  const list = phrases[lang];
  const out = [];
  let i = hash(text) % list.length;
  let left = text.length;
  while (left > 0) {
    const [en, translated] = list[i];
    if (en.length <= left || left < 12) {
      out.push(translated);
      left -= en.length + 1;
    }
    i = (i + 37) % list.length;
  }
  return out.join(languages[lang].joiner ?? ' ');
}
