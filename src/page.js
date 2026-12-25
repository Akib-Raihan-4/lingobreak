/**
 * Runs inside the web page, so it must not use anything from outside this function.
 * It remembers every piece of text, swaps it, and works out which pieces can no longer be read.
 */
export function install() {
  const SKIP = 'script,style,noscript,template,code,pre,kbd,samp,textarea,svg,math,[translate="no"],.notranslate,[contenteditable=""],[contenteditable="true"]';
  const SIDE = 3; // px of text that must be lost sideways
  const LINE = 0.35; // share of a line that must be lost up or down; less is usually empty space
  const items = [];
  const root = document.documentElement;
  const before = {dir: root.getAttribute('dir'), lang: root.getAttribute('lang')};

  (function collect(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        // Icon fonts draw a picture for a word like "arrow_drop_down". That word is never translated.
        const font = getComputedStyle(child.parentElement ?? node.host).fontFamily;
        if (/icon|symbols|awesome|glyph/i.test(font.split(',')[0])) continue;
        if ((child.data.match(/\p{L}/gu) ?? []).length > 1) items.push({node: child, text: child.data});
      } else if (child.nodeType === 1 && !child.matches(SKIP)) {
        collect(child.shadowRoot ?? child);
        if (child.shadowRoot) collect(child);
      }
    }
  })(document.body);

  const parentOf = el => el.assignedSlot ?? el.parentElement ?? el.getRootNode().host ?? null;
  const round = r => ({x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height});

  /** Text pinned to the window never makes the page itself wider. */
  function pinned(el) {
    for (let p = el; p; p = parentOf(p)) if (getComputedStyle(p).position === 'fixed') return true;
    return false;
  }

  /** The ancestors that can cut `el` off. Positioned elements escape some of them. */
  function clippers(el) {
    const found = [];
    let position = getComputedStyle(el).position;
    for (let p = el; p && p !== document.body && p !== root; p = parentOf(p)) {
      const s = getComputedStyle(p);
      const holds = s.transform !== 'none' || s.contain.includes('paint') || s.contain === 'strict' || s.contain === 'content';
      const escapes = p !== el && !holds && ((position === 'absolute' && s.position === 'static') || position === 'fixed');
      if (escapes) continue;
      if (s.display !== 'inline' && (s.overflowX !== 'visible' || s.overflowY !== 'visible')) found.push([p, s]);
      if (p !== el && (s.position !== 'static' || position === 'static')) position = s.position;
    }
    return found;
  }

  /** The nearest ancestor that looks like a box: a button, a badge, a card. */
  function visibleBox(el) {
    for (let p = el, i = 0; p && p !== document.body && i < 4; p = parentOf(p), i++) {
      const s = getComputedStyle(p);
      const filled = !/^(transparent|rgba\(.*, 0\))$/.test(s.backgroundColor) || s.backgroundImage !== 'none';
      const lined = ['Left', 'Right'].every(side => parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== 'none');
      if ((filled || lined) && p.getBoundingClientRect().width < innerWidth * 0.95) return p;
    }
    return null;
  }

  function look(item) {
    const el = item.node.parentElement ?? item.node.getRootNode().host;
    if (!item.node.isConnected || !el?.checkVisibility({opacityProperty: true, visibilityProperty: true})) return null;
    const range = document.createRange();
    range.selectNodeContents(item.node);
    let rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
    if (!rects.length) return null;

    let problem = null;
    let scrollsX = false;
    let scrollsY = false;
    let seen = rects.map(r => ({left: r.left, right: r.right, top: r.top, bottom: r.bottom}));
    let fixed = false;
    for (let p = el; p; p = parentOf(p)) if (/fixed|sticky/.test(getComputedStyle(p).position)) fixed = true;

    for (const [box, style] of clippers(el)) {
      const b = box.getBoundingClientRect();
      if (b.width < 2 || b.height < 2) return null; // hidden on purpose, for screen readers
      const left = b.left + box.clientLeft;
      const top = b.top + box.clientTop;
      const right = left + box.clientWidth;
      const bottom = top + box.clientHeight;
      if (/auto|scroll/.test(style.overflowX)) scrollsX = true;
      if (/auto|scroll/.test(style.overflowY)) scrollsY = true;
      const cutX = !scrollsX && style.overflowX !== 'visible';
      const cutY = !scrollsY && style.overflowY !== 'visible';
      const lostX = cutX ? Math.max(...rects.map(r => Math.max(left - r.left, r.right - right))) : 0;
      const lostY = cutY ? Math.max(...rects.map(r => Math.max(top - r.top, r.bottom - bottom) / r.height)) : 0;
      if (!problem && (lostX > SIDE || lostY > LINE)) {
        const dots = (style.textOverflow === 'ellipsis' && lostX > SIDE) || !/^(none|)$/.test(style.webkitLineClamp);
        problem = {kind: dots ? 'shortened' : 'cut', box};
      }
      seen = seen
        .map(r => ({
          left: cutX || scrollsX ? Math.max(r.left, left) : r.left,
          right: cutX || scrollsX ? Math.min(r.right, right) : r.right,
          top: cutY || scrollsY ? Math.max(r.top, top) : r.top,
          bottom: cutY || scrollsY ? Math.min(r.bottom, bottom) : r.bottom,
        }))
        .filter(r => r.right - r.left > 1 && r.bottom - r.top > 1);
    }

    if (!problem && !scrollsX) {
      const rtl = getComputedStyle(root).direction === 'rtl';
      const locked = [root, document.body].some(e => /hidden|clip/.test(getComputedStyle(e).overflowX));
      const lost = Math.max(...rects.map(r => {
        const leftSide = -r.left;
        const rightSide = r.right - root.clientWidth;
        return Math.max(locked || !rtl ? leftSide : 0, locked || rtl ? rightSide : 0);
      }));
      if (lost > SIDE) problem = {kind: 'offscreen', box: el};
    }

    if (!problem) {
      const box = visibleBox(el);
      if (box) {
        const b = box.getBoundingClientRect();
        const out = rects.some(r => Math.max(b.left - r.left, r.right - b.right) > SIDE || Math.max(b.top - r.top, r.bottom - b.bottom) / r.height > LINE);
        if (out && !scrollsX && !scrollsY) problem = {kind: 'spill', box};
      }
    }
    const inView = rects.some(r => r.right > 0 && r.left < root.clientWidth);
    return {el, problem, seen, fixed, inView};
  }

  /** Browsers photograph the wrong place when a right-to-left page is too wide. Undone by unmark. */
  function holdStill() {
    if (getComputedStyle(root).direction !== 'rtl') return;
    changed.push([root, root.getAttribute('style')], [document.body, document.body.getAttribute('style')]);
    root.style.setProperty('overflow-x', 'hidden', 'important');
    document.body.style.setProperty('overflow-x', 'clip', 'important');
  }

  /** Pairs of texts drawn on top of each other. */
  function overlaps(looks) {
    const flat = [];
    looks.forEach((l, i) => {
      if (l && !l.fixed) for (const r of l.seen) flat.push({i, r});
    });
    flat.sort((a, b) => a.r.top - b.r.top);
    const pairs = new Map();
    for (let a = 0; a < flat.length; a++) {
      for (let b = a + 1; b < flat.length && flat[b].r.top < flat[a].r.bottom; b++) {
        const [p, q] = [flat[a], flat[b]];
        if (p.i === q.i) continue;
        const w = Math.min(p.r.right, q.r.right) - Math.max(p.r.left, q.r.left);
        const h = Math.min(p.r.bottom, q.r.bottom) - Math.max(p.r.top, q.r.top);
        const line = Math.min(p.r.bottom - p.r.top, q.r.bottom - q.r.top);
        if (w > 4 && h > line * 0.45) {
          const spot = {x: Math.max(p.r.left, q.r.left) + w / 2 + scrollX, y: Math.max(p.r.top, q.r.top) + h / 2 + scrollY};
          pairs.set(`${Math.min(p.i, q.i)}-${Math.max(p.i, q.i)}`, [p.i, q.i, spot]);
        }
      }
    }
    return pairs;
  }

  /** False when one of the two texts is hidden behind something else at that spot. */
  function bothPainted(a, b, spot) {
    scrollTo(0, spot.y - innerHeight / 2);
    const stack = document.elementsFromPoint(spot.x - scrollX, spot.y - scrollY);
    const places = [a, b].map(el => stack.findIndex(e => e === el || el.contains(e)));
    if (places.includes(-1)) return false;
    const lower = stack[Math.max(...places)];
    return !stack.slice(0, Math.max(...places)).some(e => {
      const s = getComputedStyle(e);
      const solid = s.backgroundImage !== 'none' || (s.backgroundColor !== 'transparent' && !/^rgba\(.*, 0(\.\d+)?\)$/.test(s.backgroundColor));
      return solid && !lower.contains(e);
    });
  }

  function nameOf(el) {
    const one = e => {
      if (e.id && !/\d{3}|:/.test(e.id)) return `#${CSS.escape(e.id)}`;
      const names = [...e.classList].filter(c => /^[a-zA-Z][\w-]{1,30}$/.test(c)).slice(0, 2);
      return e.localName + names.map(c => `.${c}`).join('');
    };
    const path = [];
    for (let p = el; p && p !== root && path.length < 3; p = parentOf(p)) {
      path.unshift(one(p));
      if (path[0].startsWith('#')) break;
    }
    return path.join(' > ');
  }

  function measure() {
    scrollTo(0, 0);
    const looks = items.map(look);
    const wide = root.scrollWidth - root.clientWidth;
    const lockedX = [root, document.body].some(e => /hidden|clip/.test(getComputedStyle(e).overflowX));
    return {looks, pairs: overlaps(looks), wide: lockedX ? 0 : wide};
  }

  /** Problems in `now` that were not there in `base`. Text that was already unreadable is ignored. */
  function compare(base, now) {
    const issues = [];
    // A box that already hid some of its text is a slideshow or a moving banner: that is its job.
    const hiders = new Set(base.looks.filter(l => l?.problem?.kind === 'cut').map(l => l.problem.box));
    now.looks.forEach((l, i) => {
      if (l?.problem && base.looks[i]?.inView && !base.looks[i].problem && !hiders.has(l.problem.box)) {
        issues.push({key: `${l.problem.kind}:${i}`, kind: l.problem.kind, item: i, box: l.problem.box});
      }
    });
    const broken = new Set(issues.map(x => x.item));
    for (const [key, [a, b, spot]] of now.pairs) {
      if (base.pairs.has(key) || !base.looks[a]?.inView || !base.looks[b]?.inView || broken.has(a) || broken.has(b)) continue;
      if (!bothPainted(now.looks[a].el, now.looks[b].el, spot)) continue;
      issues.push({key: `overlap:${key}`, kind: 'overlap', item: a, other: b, box: now.looks[a].el});
    }
    return issues;
  }

  let base = measure();
  let kept = [];
  const changed = []; // [element, its own style attribute], to put back after a picture

  window.__lingobreak = {
    texts: () => items.map(i => i.text),

    swap(texts, lang, rtl) {
      items.forEach((item, i) => { item.node.data = texts[i]; });
      root.setAttribute('lang', lang);
      root.setAttribute('dir', rtl ? 'rtl' : 'ltr');
    },

    restore() {
      items.forEach(item => { item.node.data = item.text; });
      for (const [name, value] of Object.entries(before)) {
        if (value === null) root.removeAttribute(name);
        else root.setAttribute(name, value);
      }
    },

    remember() { base = measure(); },

    /** How many texts the page's own code has changed back or removed. */
    lost: texts => items.filter((item, i) => !item.node.isConnected || item.node.data !== texts[i]).length,

    find() {
      const now = measure();
      const issues = compare(base, now);
      if (now.wide > SIDE && base.wide <= SIDE) {
        // Blame the text that sticks out furthest.
        let worst = null;
        now.looks.forEach((l, i) => {
          for (const r of l?.seen ?? []) {
            const out = Math.max(r.right - root.clientWidth, -r.left);
            if (out > (worst?.out ?? SIDE) && !pinned(l.el)) worst = {out, i, el: l.el};
          }
        });
        // Or an element without readable text, such as one hidden with left: -9999px.
        if (!worst) {
          for (const el of document.body.querySelectorAll('*')) {
            const r = el.getBoundingClientRect();
            const out = Math.max(r.right - root.clientWidth, -r.left);
            if (r.width && r.height && out > (worst?.out ?? SIDE) && !pinned(el)) worst = {out, el};
          }
        }
        // A ::before or ::after can do it too, and those cannot be named.
        issues.push({key: 'sideways', kind: 'sideways', item: worst?.i, box: worst?.el ?? document.body});
      }
      kept = issues;
      return issues.map(x => x.key);
    },

    /** Keep only these problems, and join repeats such as every link in one menu. */
    keep(keys) {
      const wanted = new Set(keys);
      const groups = new Map();
      for (const x of kept) {
        if (!wanted.has(x.key)) continue;
        const el = items[x.item]?.node.parentElement ?? x.box;
        const group = `${x.kind}|${nameOf(el)}|${nameOf(x.box)}`;
        if (groups.has(group)) groups.get(group).count++;
        else groups.set(group, {...x, where: nameOf(x.box === el ? el : x.box), count: 1});
      }
      kept = [...groups.values()];
      return kept.map(x => ({
        kind: x.kind,
        where: x.where,
        count: x.count,
        original: items[x.item]?.text.trim() ?? '',
        shown: items[x.item]?.node.data.trim() ?? '',
      }));
    },

    /** Bring problem `i` into view and say which part of the window to photograph. */
    show(i, mark) {
      const x = kept[i];
      if (!x.box.isConnected || x.item === undefined) return null;
      const textOf = n => {
        const range = document.createRange();
        range.selectNodeContents(items[n].node);
        return range.getBoundingClientRect();
      };
      // A huge box says little about where the problem is. Point at the text itself instead.
      const size = x.box.getBoundingClientRect();
      const target = size.width > innerWidth * 0.8 || size.height > 400 ? items[x.item].node.parentElement : x.box;
      this.unmark();
      holdStill();
      // Cookie bars and sticky menus would cover the picture.
      for (const e of document.querySelectorAll('body *')) {
        if (/fixed|sticky/.test(getComputedStyle(e).position) && !e.contains(target)) {
          changed.push([e, e.getAttribute('style')]);
          e.style.setProperty('visibility', 'hidden', 'important');
        }
      }
      target.scrollIntoView({block: 'center', inline: 'nearest', behavior: 'instant'});
      scrollTo(0, scrollY);
      const rects = [target.getBoundingClientRect()];
      if (!rects[0].width || !rects[0].height) return null;
      for (const r of [textOf(x.item), textOf(x.other ?? x.item)]) {
        // Hidden text can be far away from its box; do not let it stretch the picture.
        if (r.width && r.width < innerWidth && Math.abs(r.left - rects[0].left) < innerWidth) rects.push(r);
      }
      if (mark) {
        const b = round(rects[0]);
        const m = document.createElement('div');
        m.id = 'lingobreak-mark';
        m.style.cssText = `all:initial;position:absolute;left:${b.x - 4}px;top:${b.y - 4}px;width:${b.w + 8}px;height:${b.h + 8}px;box-sizing:border-box;border:2px solid #e5202b;border-radius:4px;pointer-events:none;z-index:2147483647`;
        root.append(m);
      }
      // Always show some surroundings, so that the place is easy to recognise.
      const span = (from, to, least, limit) => {
        const pad = Math.max(24, (least - (to - from)) / 2);
        return [Math.max(0, from - pad), Math.min(limit, to + pad)];
      };
      const [left, right] = span(Math.min(...rects.map(r => r.left)), Math.max(...rects.map(r => r.right)), 420, root.clientWidth);
      const [top, end] = span(Math.min(...rects.map(r => r.top)), Math.max(...rects.map(r => r.bottom)), 150, innerHeight);
      const bottom = Math.min(end, top + 420);
      return right - left > 8 && bottom - top > 8 ? {x: left, y: top, width: right - left, height: bottom - top} : null;
    },

    /** Get ready for a picture of the first screen. */
    top() {
      holdStill();
      scrollTo(0, 0);
    },

    unmark() {
      document.getElementById('lingobreak-mark')?.remove();
      for (const [e, style] of changed.splice(0)) {
        if (style === null) e.removeAttribute('style');
        else e.setAttribute('style', style);
      }
    },
  };
  return items.length;
}
