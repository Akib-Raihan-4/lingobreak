#!/usr/bin/env node
import {writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {check} from './check.js';
import {languages} from './languages.js';
import {readOptions, UsageError} from './options.js';
import {kinds, plural, report, screen} from './report.js';

const help = `lingobreak: see where your website breaks in other languages, before you translate it.

  lingobreak <address> [options]

  --lang    languages to try, or "all"        (default: de,bn,ar)
  --width   screen widths in pixels           (default: 390,1280)
  --out     where to save the report          (default: lingobreak-report.html)
  --fail    exit with an error if anything breaks, for automatic checks

  Languages: ${Object.entries(languages).map(([code, l]) => `${code} ${l.name}`).join(', ')}`;

const LISTED = 5; // problems named in the terminal, per language and screen size

function progress({lang, width, issues}) {
  const lines = [`  ${languages[lang].name.padEnd(11)} ${screen(width).padEnd(16)} ${issues.length ? plural(issues.length, 'problem') : 'ok'}`];
  for (const {kind, where} of issues.slice(0, LISTED)) lines.push(`      ${kinds[kind].title}: ${where}`);
  if (issues.length > LISTED) lines.push(`      and ${issues.length - LISTED} more in the report`);
  console.log(lines.join('\n'));
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  if (options.help) return console.log(help);
  console.log(`Checking ${options.url}\n`);
  const result = await check(options.url, {...options, log: progress});
  await writeFile(options.out, report(result));
  if (!result.results[0].count) console.log('\nNo text was found on this page.');
  if (result.pageLang && !/^en\b/i.test(result.pageLang)) {
    console.log(`\nNote: this page says it is in "${result.pageLang}". The lengths are based on English, so expect less accurate results.`);
  }
  if (result.results.some(r => r.lost > r.count / 5)) {
    console.log("\nNote: the page's own code changed some of the text back, so problems may be missing.");
  }
  console.log(`\nOpen the report to see your page in each language:\n${pathToFileURL(options.out).href}`);
  if (options.fail && result.results.some(r => r.issues.length)) process.exitCode = 1;
}

main().catch(error => {
  const reason = error.message.split('\n')[0].replace(/^page\.goto: /, '');
  console.error(`lingobreak: ${reason}`);
  if (error instanceof UsageError) console.error('Run "lingobreak --help" for the options.');
  process.exitCode = 1;
});
