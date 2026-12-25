import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, test} from 'node:test';
import {check} from '../src/check.js';
import {languages, standIn} from '../src/languages.js';
import {readOptions, UsageError} from '../src/options.js';
import {report} from '../src/report.js';

const page = name => new URL(name, import.meta.url).href;
const all = Object.keys(languages);
const found = async (name, langs, widths = [390, 1280]) => {
  const {results} = await check(page(name), {langs, widths});
  return results.flatMap(r => r.issues.map(({before, after, ...i}) => ({...i, width: r.width, pictured: Boolean(before && after && before !== after)})));
};

describe('in a real browser', {concurrency: 3}, () => {
  test('finds every kind of break and photographs it', async () => {
    const issues = await found('broken.html', ['fr'], [1280]);
    assert.deepEqual(issues.map(i => `${i.kind} ${i.where}`).sort(), ['cut #fixed', 'overlap #card > h2', 'shortened #dots', 'spill #badge']);
    for (const issue of issues) assert.ok(issue.pictured, issue.kind);
  });

  test('stays quiet about a healthy page in every language', async () => {
    assert.deepEqual(await found('healthy.html', all), []);
  });

  test('ignores hidden, scrolling, sliding, icon and already broken text', async () => {
    assert.deepEqual(await found('tricky.html', all), []);
  });

  test('finds a page that only becomes too wide from right to left', async () => {
    const issues = await found('rtl.html', ['de', 'ar'], [1280]);
    assert.deepEqual(issues.map(i => `${i.lang} ${i.kind}`), ['ar sideways']);
  });

  test('blames the text that made the page too wide, not a hidden drawer', async () => {
    const issues = await found('wide.html', ['fr'], [390]);
    assert.deepEqual(issues.map(i => `${i.kind} ${i.where}`), ['sideways #title']);
  });
});

test('uses real translations and keeps the spaces around a text', () => {
  assert.equal(standIn(' Sign in\n', 'fr'), ' Se connecter\n');
  assert.equal(standIn('Some Label', 'de'), standIn('Some Label', 'de'));
  for (const lang of all) {
    for (const length of [2, 12, 40, 41, 300]) assert.ok(standIn('x'.repeat(length), lang).length > 0);
  }
});

test('reads addresses and options', () => {
  assert.equal(readOptions(['example.com']).url, 'https://example.com/');
  assert.equal(readOptions(['localhost:3000/a']).url, 'http://localhost:3000/a');
  assert.deepEqual(readOptions(['a.com', '--lang', 'all']).langs, all);
  assert.deepEqual(readOptions(['a.com', '--width', '800']).widths, [800]);
  for (const bad of [[], ['a.com', 'b.com'], ['ftp://a.com'], ['a.com', '--lang', 'xx'], ['a.com', '--lang', 'toString'], ['a.com', '--width', 'big'], ['a.com', '--what'], ['a.com', '--out', 'no-such-folder/report.html'], ['a.com', '--out', tmpdir()]]) {
    assert.throws(() => readOptions(bad), UsageError, bad.join(' '));
  }
});

test('page text cannot add its own HTML to the report', () => {
  const nasty = '<img src=x onerror=alert(1)>';
  const issue = {kind: 'cut', where: nasty, count: 1, original: nasty, shown: nasty, lang: 'de', before: null, after: 'AAAA'};
  const html = report({url: nasty, title: nasty, results: [{lang: 'de', width: 390, issues: [issue]}]});
  assert.ok(!html.includes('<img src=x'));
});

const cli = (...args) =>
  spawnSync(process.execPath, [fileURLToPath(new URL('../src/cli.js', import.meta.url)), ...args], {encoding: 'utf8'});

test('the command names the problems, saves a report with pictures and can fail on purpose', () => {
  const folder = mkdtempSync(join(tmpdir(), 'lingobreak-'));
  try {
    const out = join(folder, 'report.html');
    const args = [page('broken.html'), '--lang', 'fr', '--width', '1280', '--out', out];
    const run = cli(...args);
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /4 problems\n +Text is cut off: #fixed/);
    // The page before and in French.
    assert.equal(readFileSync(out, 'utf8').match(/data:image\/jpeg/g).length, 2);
    assert.equal(cli(...args, '--fail').status, 1);
  } finally {
    rmSync(folder, {recursive: true});
  }
});

test('the command explains a page that does not exist', () => {
  const run = cli(page('missing.html'));
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^lingobreak: net::ERR_FILE_NOT_FOUND/);
});
