# lingobreak

[![Tests](https://github.com/Akib-Raihan-4/lingobreak/actions/workflows/test.yml/badge.svg)](https://github.com/Akib-Raihan-4/lingobreak/actions/workflows/test.yml)

See where your website breaks in other languages, before you translate it.

```bash
npx github:Akib-Raihan-4/lingobreak yoursite.com
```

| Your page | The same page in German |
| --- | --- |
| [![A tea shop page in English where everything fits](docs/before.png)](https://akib-raihan-4.github.io/lingobreak/) | [![The same page with German words: the yellow badge is too small, headings cover the text below, and one heading runs out of its card](docs/after.png)](https://akib-raihan-4.github.io/lingobreak/) |

**[See the full example report](https://akib-raihan-4.github.io/lingobreak/)**

German words are longer. Arabic runs from right to left. Bangla letters are taller. lingobreak opens your page in a real browser, swaps every text for real interface words in the other language, and shows you what no longer fits, with pictures and a hint on how to fix it.

It finds text that is cut off, ends in dots, spills out of its button, covers other text or runs off the screen, and pages that start to scroll sideways. Only problems that are **not** in your original page are listed.

## Use it

You need [Node.js](https://nodejs.org) 20 or newer, and Google Chrome or Microsoft Edge. No account, no API key, and nothing is uploaded: everything runs on your computer.

```bash
npx github:Akib-Raihan-4/lingobreak localhost:3000
npx github:Akib-Raihan-4/lingobreak yoursite.com --lang ja,he --width 360,768
npx github:Akib-Raihan-4/lingobreak yoursite.com --lang all --out report.html
```

To use the short command `lingobreak`, install it once with `npm install -g github:Akib-Raihan-4/lingobreak`.

| Option | What it does | Default |
| --- | --- | --- |
| `--lang` | Languages to try, or `all` | `de,bn,ar` |
| `--width` | Screen widths in pixels | `390,1280` |
| `--out` | Where to save the report | `lingobreak-report.html` |
| `--fail` | Exit with an error if anything breaks | off |

Languages: Arabic `ar`, Bangla `bn`, German `de`, Spanish `es`, French `fr`, Hebrew `he`, Hindi `hi`, Japanese `ja`, Korean `ko`, Polish `pl`, Russian `ru`, Thai `th`, Vietnamese `vi`. Arabic and Hebrew also turn the page right to left.

### Check every change automatically

With `--fail`, lingobreak can stop a pull request that breaks a language. In GitHub Actions, after your site has started:

```yaml
- run: npx github:Akib-Raihan-4/lingobreak localhost:3000 --lang all --fail
```

## Good to know

- The new words are **not a translation** of your page. They are real phrases from a real app, picked to be about as long as your text would be in that language.
- It expects a page in English.
- Names stay the same in every language, but lingobreak cannot tell what is a name. Add `translate="no"` to brand and product names, which also helps browser translators.
- It checks the page as it looks after loading. Closed menus, pop-ups, placeholders and text inside pictures are not checked, and neither are pages behind a login.
- Letters are drawn with your page's own fonts, or the ones on your computer if the page has none for that language.

## Work on it

```bash
npm install
npm test
```

The tests open small pages in a real browser: one where everything breaks, and others where nothing may be reported. If lingobreak reports something on your site that looks fine, please open an issue with the address.

## Licence

MIT. The phrases come from the translations of [Excalidraw](https://github.com/excalidraw/excalidraw), also MIT ([notice](src/phrases.LICENSE.txt)).
