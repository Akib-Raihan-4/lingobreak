import {statSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {languages} from './languages.js';

export class UsageError extends Error {}

export function readOptions(args) {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        lang: {type: 'string', default: 'de,bn,ar'},
        width: {type: 'string', default: '390,1280'},
        out: {type: 'string', default: 'lingobreak-report.html'},
        fail: {type: 'boolean', default: false},
        help: {type: 'boolean', short: 'h'},
      },
    });
  } catch (error) {
    throw new UsageError(error.message);
  }
  const {values, positionals} = parsed;
  if (values.help) return {help: true};
  if (positionals.length !== 1) throw new UsageError('Give one address, for example: lingobreak example.com');

  const [address] = positionals;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(address);
  const full = /^[a-z]+:\/\//i.test(address) ? address : `${local ? 'http' : 'https'}://${address}`;
  if (!URL.canParse(full) || !/^(https?|file):$/.test(new URL(full).protocol)) {
    throw new UsageError(`"${address}" is not a web address.`);
  }

  const langs = values.lang === 'all' ? Object.keys(languages) : [...new Set(values.lang.split(',').map(l => l.trim()))];
  const unknown = langs.filter(l => !Object.hasOwn(languages, l));
  if (unknown.length) throw new UsageError(`Unknown language: ${unknown.join(', ')}. Choose from ${Object.keys(languages).join(', ')}.`);

  const widths = [...new Set(values.width.split(',').map(Number))];
  if (!widths.every(w => Number.isInteger(w) && w >= 200 && w <= 4000)) throw new UsageError('Widths must be whole numbers from 200 to 4000.');

  const out = resolve(values.out);
  const isFolder = path => statSync(path, {throwIfNoEntry: false})?.isDirectory();
  if (!isFolder(dirname(out))) throw new UsageError(`Cannot save the report: the folder ${dirname(out)} does not exist.`);
  if (isFolder(out)) throw new UsageError(`Cannot save the report: ${out} is a folder. Add a file name, for example: report.html`);
  return {url: new URL(full).href, langs, widths, fail: values.fail, out};
}
