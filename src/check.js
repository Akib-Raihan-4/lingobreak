import {chromium} from 'playwright-core';
import {languages, standIn} from './languages.js';
import {install} from './page.js';

const PICTURES = 12; // per language and screen size
const HEIGHTS = {phone: 844, desktop: 900};

const call = (page, name, ...args) =>
  page.evaluate(([n, a]) => window.__lingobreak[n](...a), [name, args]);

/** Let fonts load and the layout settle after the text changes. */
const settle = page =>
  page.evaluate(async () => {
    await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]);
    await new Promise(r => setTimeout(r, 150));
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

async function openBrowser() {
  for (const channel of ['chrome', 'msedge', 'chromium']) {
    try {
      return await chromium.launch({channel, chromiumSandbox: true});
    } catch (error) {
      if (!/not found|doesn't exist|not supported/i.test(error.message)) throw error;
    }
  }
  throw new Error('lingobreak needs Google Chrome or Microsoft Edge. Install one of them and try again.');
}

async function openPage(browser, url, width) {
  const page = await browser.newPage({
    viewport: {width, height: width < 700 ? HEIGHTS.phone : HEIGHTS.desktop},
    // Not isMobile: phones zoom out when a page is too wide, and then nothing can be measured.
    hasTouch: width < 700,
    reducedMotion: 'reduce',
    locale: 'en-US',
  });
  page.setDefaultTimeout(30_000);
  const response = await page.goto(url, {waitUntil: 'domcontentloaded'});
  if (response && response.status() >= 400) {
    throw new Error(`${url} answered with an error (${response.status()}), so there is nothing to check.`);
  }
  await page.waitForLoadState('load', {timeout: 15_000}).catch(() => {});
  await page.waitForLoadState('networkidle', {timeout: 5_000}).catch(() => {});
  await page.addStyleTag({content: '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}html{scroll-behavior:auto!important}'}).catch(() => {});
  // Scroll through once so that parts which load late are there from the start.
  await page.evaluate(async () => {
    for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 20_000); y += innerHeight) {
      scrollTo(0, y);
      await new Promise(r => setTimeout(r, 60));
    }
    scrollTo(0, 0);
  });
  await settle(page);
  return page;
}

async function photograph(page, count, mark) {
  const pictures = [];
  for (let i = 0; i < Math.min(count, PICTURES); i++) {
    const clip = await call(page, 'show', i, mark);
    // A page can move between measuring and photographing; a missing picture is better than no report.
    const image = clip && (await page.screenshot({clip, type: 'png'}).catch(() => null));
    pictures.push(image ? image.toString('base64') : null);
  }
  await call(page, 'unmark');
  return pictures;
}

/** The first screen, as a visitor would see it. */
async function firstScreen(page) {
  await call(page, 'top');
  const image = await page.screenshot({type: 'jpeg', quality: 70}).catch(() => null);
  await call(page, 'unmark');
  return image && image.toString('base64');
}

async function checkLanguage(page, lang, originals) {
  const texts = originals.map(t => standIn(t, lang));
  await call(page, 'remember');
  await call(page, 'swap', texts, lang, Boolean(languages[lang].rtl));
  await settle(page);
  const first = await call(page, 'find');

  // The same check with the original text back. Whatever is still "broken" now is the page moving
  // by itself, a slideshow for example, and not the language.
  await call(page, 'restore');
  await settle(page);
  const noise = new Set(await call(page, 'find'));

  await call(page, 'swap', texts, lang, Boolean(languages[lang].rtl));
  await settle(page);
  const again = new Set(await call(page, 'find'));
  const issues = await call(page, 'keep', first.filter(k => again.has(k) && !noise.has(k)));
  const lost = await call(page, 'lost', texts);

  const view = await firstScreen(page);
  const after = await photograph(page, issues.length, true);
  await call(page, 'restore');
  await settle(page);
  const before = await photograph(page, issues.length, false);
  return {
    lost,
    view,
    issues: issues.map((issue, i) => ({...issue, lang, before: before[i] ?? null, after: after[i] ?? null})),
  };
}

/** Check one page. `log` is told about progress. */
export async function check(url, {langs, widths, log = () => {}}) {
  const browser = await openBrowser();
  try {
    const runs = await Promise.all(widths.map(async width => {
      const page = await openPage(browser, url, width);
      const count = await page.evaluate(install);
      const originals = await call(page, 'texts');
      const pageLang = await page.evaluate(() => document.documentElement.lang);
      const view = await firstScreen(page);
      const results = [];
      for (const lang of langs) {
        const result = {lang, width, count, ...(await checkLanguage(page, lang, originals))};
        results.push(result);
        log(result);
      }
      return {title: await page.title(), pageLang, view: {width, view}, results};
    }));
    return {url, title: runs[0].title, pageLang: runs[0].pageLang, views: runs.map(r => r.view), results: runs.flatMap(r => r.results)};
  } finally {
    await browser.close();
  }
}
