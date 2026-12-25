# lingobreak

See where your website breaks in other languages, before you translate it.

```bash
npx github:Akib-Raihan-4/lingobreak yoursite.com
```

![A report showing a German badge spilling out of its box and a German heading covering the text below it](docs/report.png)

"Add to basket" fits its button. The German version may not. lingobreak opens your page in a real browser, swaps every text for real interface words in the other language, and shows you what no longer fits, with a picture before and after.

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

Languages: Arabic `ar`, Bangla `bn`, German `de`, Spanish `es`, French `fr`, Hebrew `he`, Hindi `hi`, Japanese `ja`, Korean `ko`, Polish `pl`, Russian `ru`, Thai `th`, Vietnamese `vi`. Arabic and Hebrew also turn the page right to left.

The defaults cover three different ways to break: German is long, Bangla has tall letters, and Arabic runs from right to left.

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
