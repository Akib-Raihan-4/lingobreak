import {languages} from './languages.js';

export const kinds = {
  cut: {title: 'Text is cut off', fix: 'Let the box grow: use min-width and min-height instead of a fixed size, or allow the text to wrap.'},
  shortened: {title: 'Text ends in dots', fix: 'The rest of the text is hidden. Allow a second line, or make the full text available some other way.'},
  spill: {title: 'Text spills out of its box', fix: 'Use padding with min-width and min-height instead of a fixed size, and check white-space: nowrap.'},
  overlap: {title: 'Text covers other text', fix: 'Something here has a fixed height or position. Let it move down when its neighbour grows.'},
  offscreen: {title: 'Text runs off the screen', fix: 'Allow wrapping, and check for fixed widths, white-space: nowrap and left or right offsets.'},
  sideways: {title: 'The page scrolls sideways', fix: 'One element became wider than the screen. Allow it to wrap or shrink (min-width: 0 helps inside flex and grid). In right-to-left languages, text hidden with left: -9999px does this too.'},
};

export const screen = width => `${width < 700 ? 'phone' : 'desktop'}, ${width}px`;
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const esc = value =>
  String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
const short = text => (text.length > 90 ? `${text.slice(0, 90)}…` : text);

function picture(data, label) {
  const image = data
    ? `<img src="data:image/png;base64,${data}" alt="${esc(label)}">`
    : '<p class="none">No picture</p>';
  return `<figure><figcaption>${esc(label)}</figcaption>${image}</figure>`;
}

/** The first screen on every screen size, next to each other. */
function screens(views, name) {
  const shown = views.filter(v => v.view);
  if (!shown.length) return '';
  return `<div class="screens">${shown.map(({width, view}) =>
    `<img style="flex:${width} 1 0" src="data:image/jpeg;base64,${view}" alt="${esc(`The page in ${name} on a ${screen(width)} screen`)}">`).join('')}</div>`;
}

/** The same problem on several screen sizes becomes one entry. */
function joinWidths(runs) {
  const joined = new Map();
  for (const {width, issues} of runs) {
    for (const issue of issues) {
      const key = `${issue.kind}|${issue.where}`;
      const known = joined.get(key);
      if (!known) joined.set(key, {...issue, widths: [width]});
      else if (!known.widths.includes(width)) known.widths.push(width);
    }
  }
  return [...joined.values()];
}

function card(issue) {
  const lang = languages[issue.lang];
  const {title, fix} = kinds[issue.kind];
  return `<article>
<h3>${esc(title)}${issue.count > 1 ? ` <span class="count">in ${issue.count} similar places</span>` : ''}</h3>
<p class="where">${esc(issue.widths.map(screen).join(' and '))} · <code>${esc(issue.where)}</code></p>
<div class="pair">${picture(issue.before, 'Original')}${picture(issue.after, lang.name)}</div>
<p class="text"><q>${esc(short(issue.original))}</q> was replaced with <q lang="${issue.lang}" dir="auto">${esc(short(issue.shown))}</q></p>
<p class="fix">${esc(fix)}</p>
</article>`;
}

export function report({url, title, views = [], results}, when = new Date()) {
  const langs = [...new Set(results.map(r => r.lang))];
  const found = Object.fromEntries(langs.map(l => [l, joinWidths(results.filter(r => r.lang === l))]));
  const total = langs.reduce((sum, l) => sum + found[l].length, 0);
  const sections = langs.map(lang => {
    const issues = found[lang];
    const rest = issues.filter(i => !i.after);
    return `<section id="${lang}">
<h2>${esc(languages[lang].name)} <span class="count">${issues.length ? plural(issues.length, 'problem') : 'nothing broke'}</span></h2>
${screens(results.filter(r => r.lang === lang), languages[lang].name)}
${issues.filter(i => i.after).map(card).join('\n')}
${rest.length ? `<details><summary>${rest.length} more without pictures</summary><ul>${rest.map(i => `<li>${esc(kinds[i.kind].title)} · ${esc(i.widths.map(screen).join(' and '))} · <code>${esc(i.where)}</code><br>${esc(kinds[i.kind].fix)}</li>`).join('')}</ul></details>` : ''}
</section>`;
  });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>lingobreak: ${esc(title || url)}</title>
<style>
:root{color-scheme:light dark;--ink:#1c1b19;--soft:#66625a;--line:#dedad1;--paper:#faf8f4;--card:#fff;--red:#c8141f}
@media (prefers-color-scheme:dark){:root{--ink:#f0ede6;--soft:#a5a097;--line:#38352f;--paper:#161513;--card:#201e1b;--red:#ff6b70}}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 system-ui,sans-serif}
main{max-width:1080px;margin:0 auto;padding:48px 20px 80px}
h1{font-size:clamp(28px,5vw,44px);line-height:1.1;letter-spacing:-.02em;margin:0 0 12px;text-wrap:balance}
h1 b{color:var(--red)}
h2{font-size:26px;margin:56px 0 16px;padding-top:20px;border-top:2px solid var(--ink)}
h3{font-size:18px;margin:0}
.lead,.where,.fix,.count,.none,figcaption{color:var(--soft)}
.lead{margin:0;overflow-wrap:anywhere}
.count{font-size:15px;font-weight:400}
nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:24px}
nav a{color:inherit;text-decoration:none;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:6px 12px}
nav a:hover,nav a:focus-visible{border-color:var(--ink)}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px;margin:16px 0}
article p{margin:8px 0 0}
.where{font-size:14px;overflow-wrap:anywhere}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:16px;margin:16px 0}
li{margin:10px 0;overflow-wrap:anywhere}
/* flex-grow follows the real widths, so a phone looks small next to a desktop. */
.screens{display:flex;gap:16px;align-items:flex-start;margin:16px 0}
.screens img{min-width:0}
figure{margin:0;min-width:0}
figcaption{font-size:14px;margin-bottom:6px}
img{display:block;max-width:100%;height:auto;border:1px solid var(--line);border-radius:6px;background:#fff}
code{font:13px/1.4 ui-monospace,monospace}
footer{margin-top:64px;color:var(--soft);font-size:14px;max-width:70ch}
</style>
</head>
<body><main>
<h1>${total ? `<b>${plural(total, 'problem')}</b> in ${plural(langs.length, 'language')}` : `Nothing broke in ${plural(langs.length, 'language')}`}</h1>
<p class="lead">${esc(url)}<br>${esc(when.toLocaleDateString('en-CA'))}</p>
<nav>${langs.map(l => `<a href="#${l}">${esc(languages[l].name)} · ${found[l].length}</a>`).join('')}</nav>
${views.some(v => v.view) ? `<section><h2>Your page now</h2>${screens(views, 'its own language')}</section>` : ''}
${sections.join('\n')}
<footer>The replaced words are real interface phrases of a typical length for each language. They are not translations of this page. Only problems that were not there in the original are listed. Made with lingobreak.</footer>
</main></body></html>
`;
}
