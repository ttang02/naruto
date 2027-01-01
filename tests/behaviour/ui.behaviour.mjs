/* What a visitor can do with the interface, checked in the real page.

   One browser, one page, scenarios in order (booting takes seconds, so they
   share it and each puts back what it toggled). Run with
   `npm run test:behaviour`. */

import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { openAtlas } from './browser.mjs';

let page;

const text = (selector) => page.run(`document.querySelector(${JSON.stringify(selector)})?.textContent.trim()`);
const attr = (selector, name) => page.run(`document.querySelector(${JSON.stringify(selector)})?.getAttribute(${JSON.stringify(name)})`);
const hasClass = (selector, name) => page.run(`document.querySelector(${JSON.stringify(selector)}).classList.contains(${JSON.stringify(name)})`);
const percent = () => page.run("parseInt(document.getElementById('route-pct').textContent, 10)");
const search = () => page.run('location.search');
const world = (expression) => page.run(`await import('/src/data/world.js').then(({ LOCATIONS, ROUTES }) => (${expression}))`);

/* Where the blue dot of Sasuke is on the minimap, or null. The dots of Sakura
   and Kakashi are painted after his: while the three stand together at the
   start they cover it, so null is an answer to ask again, not a failure. */
const SASUKE_BLIP = `(() => {
  const canvas = document.getElementById('minimap-canvas');
  const { data, width } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  let x = 0, y = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] === 74 && data[i + 1] === 144 && data[i + 2] === 200) { x += (i / 4) % width; y += Math.floor(i / 4 / width); n++; }
  }
  return n ? { x: x / n, y: y / n } : null;
})()`;

const openCenter = (view) => page.run(`window.dispatchEvent(new CustomEvent('naruto:center-open', { detail: { view: '${view}' } }))`);

async function closeCenter() {
  await page.run("window.dispatchEvent(new CustomEvent('naruto:center-close'))");
  await page.waitFor("!document.body.classList.contains('shinobi-center-open')");
}

/* The state the Shinobi Center shows for one command. */
async function centerAction(view, id) {
  await openCenter(view);
  const found = await page.waitFor(`(() => {
    const button = document.querySelector('[data-action-id="${id}"]');
    return button && { active: button.classList.contains('is-active'), state: button.querySelector('.shinobi-action__state').textContent.trim() };
  })()`, { what: `the Center command ${id}` });
  await closeCenter();
  return found;
}

/* A visitor runs a command: the Center opens, the command is clicked. The old
   HUD buttons for these are hidden on purpose, so this is the way in. */
async function useCommand(view, id) {
  await openCenter(view);
  // A click aimed while the panel is still sliding in can land beside it.
  await page.waitFor("document.querySelector('.shinobi-center').getAnimations().length === 0", { what: 'the Center to settle' });
  await page.run("document.getElementById('shinobi-center-status').textContent = ''");
  await page.click(`[data-action-id="${id}"]`);
  await page.waitFor("/(terminé|indisponible)\.$/.test(document.getElementById('shinobi-center-status').textContent)", { what: `the command ${id} to finish` });
  await closeCenter();
}

const labelsOpacity = () => page.run("document.getElementById('labels').style.opacity");

before(async () => {
  page = await openAtlas();
  await page.open();
  await page.run('localStorage.clear()');
  await page.open();
}, { timeout: 200000 });

after(async () => { await page?.close(); });

describe('phase and route', { timeout: 120000 }, () => {
  test('a phase chip changes the journey, the dossier and the address', async () => {
    await page.click('.chip[data-phase="p2"]');
    assert.equal(await attr('.chip[data-phase="p2"]', 'aria-selected'), 'true');
    assert.equal(await attr('.chip[data-phase="p1"]', 'aria-selected'), 'false');
    assert.equal(await text('#journey-title'), await world('ROUTES.p2.title'));
    assert.match(await search(), /phase=p2/);
    // The first place of the chapter, or a later one if a long first frame let
    // the route walk past it.
    const places = await world('ROUTES.p2.steps.map((step) => LOCATIONS.find((l) => l.id === step.id).name)');
    await page.waitFor(`${JSON.stringify(places)}.includes(document.getElementById('dossier-title').textContent)`, { what: 'a place of the chapter in the dossier' });
  });

  test('the route draws itself: the progress and the distance advance', async () => {
    await page.click('.chip[data-phase="p1"]');
    await page.waitFor("document.getElementById('route-progress').classList.contains('is-visible')");
    const early = await percent();
    // Waited for rather than after a fixed pause: on a slow machine a second
    // and a half of frames is not enough to move a whole percent.
    await page.waitFor(`parseInt(document.getElementById('route-pct').textContent, 10) > ${early}`, { timeout: 30000, what: `the progress to go past ${early}%` });
    await page.waitFor("Number(document.getElementById('dist-val').textContent) > 0", { what: 'the distance to count' });
  });

  test('Sasuke walks his own route on the minimap', async () => {
    await page.click('.chip[data-phase="p1"]');
    await page.waitFor("document.getElementById('minimap').classList.contains('is-visible')");
    // Looked for until it shows, then until it has gone somewhere: a fixed
    // wait would land on the moment his dot is under the other two.
    const start = await page.waitFor(SASUKE_BLIP, { what: 'his dot on the minimap' });
    // His route is long: a few pixels is walking, not the dot shifting under a neighbour.
    await page.waitFor(`(() => {
      const now = ${SASUKE_BLIP};
      return now && Math.hypot(now.x - ${start.x}, now.y - ${start.y}) > 5;
    })()`, { what: `his dot to move away from ${JSON.stringify(start)}` });
  });

  test('the space bar starts the route again', async () => {
    await page.click('.chip[data-phase="p1"]');
    await page.waitFor("parseInt(document.getElementById('route-pct').textContent, 10) > 60");
    await page.run('document.activeElement?.blur()');
    await page.key(' ');
    const again = await percent();
    assert.ok(again < 45, `the progress is back near the start, got ${again}`);
  });

  test('the scrubber moves the route and names the arc of the current phase', async () => {
    await page.click('.chip[data-phase="p2"]');
    await page.waitFor("getComputedStyle(document.getElementById('scrub-hud')).display !== 'none'");
    await page.run(`(() => {
      const scrub = document.getElementById('scrub');
      scrub.value = '0.5';
      scrub.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    assert.equal(await text('#route-pct'), '50%');
    const label = await page.run(`await Promise.all([import('/src/data/world.js'), import('/src/features/journey-progress.js')])
      .then(([{ ROUTES }, { NarutoJourneyProgress }]) => NarutoJourneyProgress.labelForProgress(ROUTES.p2, 0.5))`);
    await page.waitFor(`document.getElementById('scrub-step').textContent === ${JSON.stringify(label)}`, { what: `the arc ${label}` });
  });

  test('the whole-world view has no route to start again', async () => {
    await page.run('document.activeElement?.blur()');
    await page.key('0');
    assert.equal(await attr('.chip[data-phase="all"]', 'aria-selected'), 'true');
    await page.waitFor("getComputedStyle(document.getElementById('scrub-hud')).display === 'none'", { what: 'the scrubber to go' });
    const before = await text('#route-pct');
    await page.key(' ');
    await page.sleep(700);
    assert.equal(await text('#route-pct'), before);
    await page.key('3');
    assert.equal(await attr('.chip[data-phase="p3"]', 'aria-selected'), 'true');
  });
});

describe('places', { timeout: 60000 }, () => {
  test('a step of the journey selects its place', async () => {
    await page.click('.chip[data-phase="p1"]');
    const step = await world('ROUTES.p1.steps[1].id');
    const name = await world(`LOCATIONS.find((l) => l.id === ${JSON.stringify(step)}).name`);
    await page.click(`#steps .step[data-id="${step}"]`);
    await page.waitFor(`document.getElementById('dossier-title').textContent === ${JSON.stringify(name)}`);
    assert.match(await search(), new RegExp(`loc=${step}`));
    await page.click('#btn-recenter');
    await page.waitFor("!document.body.classList.contains('village-focus')");
  });

  test('the palette moves its choice with the arrows and goes to a place', async () => {
    await page.key('k', { ctrl: true });
    await page.waitFor("document.getElementById('cmdk').classList.contains('is-open')");
    await page.type('gakure');
    await page.waitFor("document.querySelectorAll('#cmdk-list li').length > 1");
    await page.key('ArrowDown');
    assert.equal(await attr('#cmdk-list li:nth-child(2)', 'aria-selected'), 'true');
    await page.key('ArrowUp');
    assert.equal(await attr('#cmdk-list li:nth-child(1)', 'aria-selected'), 'true');
    const name = await text('#cmdk-list li:nth-child(1) .cmdk__name');
    await page.key('Enter');
    assert.equal(await hasClass('#cmdk', 'is-open'), false);
    await page.waitFor(`document.getElementById('dossier-title').textContent === ${JSON.stringify(name)}`);
    await page.click('#btn-recenter');
    await page.waitFor("!document.body.classList.contains('village-focus')");
  });

  test('the palette runs a command of the Center', async () => {
    await page.key('k', { ctrl: true });
    await page.waitFor("document.getElementById('cmdk').classList.contains('is-open')");
    await page.type('Noms des lieux');
    await page.waitFor("document.querySelector('#cmdk-list li[data-kind=\"action\"][data-id=\"labels\"]')");
    await page.click('#cmdk-list li[data-id="labels"]');
    await page.waitFor("document.getElementById('labels').style.opacity === '0'");
    assert.equal(await hasClass('#cmdk', 'is-open'), false);
    await page.run('document.activeElement?.blur()');
    await page.key('l');
    assert.equal(await labelsOpacity(), '1');
  });

  test('the tour of the localities starts at Tanzaku, and the other tour takes over from it', async () => {
    const name = (id) => world(`LOCATIONS.find((l) => l.id === ${JSON.stringify(id)}).name`);
    const dossier = (title) => page.waitFor(`document.getElementById('dossier-title').textContent === ${JSON.stringify(title)}`, { what: `the dossier of ${title}` });
    // The whole-world view plays no route: a checkpoint of one would take the dossier from the tour.
    await page.click('.chip[data-phase="all"]');
    try {
      await useCommand('explorer', 'localities-tour');
      await dossier(await name('tanzaku'));
      assert.equal((await centerAction('explorer', 'localities-tour')).active, true);
      assert.equal((await centerAction('explorer', 'guided-tour')).active, false);

      // Asking for the villages while the localities walk switches to them.
      await useCommand('explorer', 'guided-tour');
      await dossier(await name('konoha'));
      assert.equal((await centerAction('explorer', 'guided-tour')).active, true);
      assert.equal((await centerAction('explorer', 'localities-tour')).active, false);
    } finally {
      // The tour moves the selection on a timer: put it back for the next scenarios.
      if ((await centerAction('explorer', 'guided-tour')).active) await useCommand('explorer', 'guided-tour');
      if ((await centerAction('explorer', 'localities-tour')).active) await useCommand('explorer', 'localities-tour');
    }
    assert.equal((await centerAction('explorer', 'guided-tour')).active, false);
    assert.equal((await centerAction('explorer', 'localities-tour')).active, false);
  });

  test('a tour shows where it is, can be held, and leaves the notebook alone', async () => {
    const hud = (selector) => text(`#tour-hud ${selector}`);
    const found = () => page.run("localStorage.getItem('naruto.discovered') ?? ''");
    await page.click('.chip[data-phase="all"]');
    const before = await found();
    try {
      await useCommand('explorer', 'localities-tour');
      await page.waitFor("!document.getElementById('tour-hud').hidden", { what: 'the tour bar' });
      assert.equal(await hud('.tour-hud__count'), '1/17');
      assert.match((await centerAction('explorer', 'localities-tour')).state, /EN COURS · 1\/17/);

      // Held, the tour stays on its place for longer than a stop lasts.
      await page.click('#tour-hud .tour-hud__pause');
      assert.equal(await hud('.tour-hud__pause'), '▶');
      await page.sleep(6800);
      assert.equal(await hud('.tour-hud__count'), '1/17');
      assert.equal(await text('#dossier-title'), await world("LOCATIONS.find((l) => l.id === 'tanzaku').name"));

      // Resumed, it moves on to the next place at once.
      await page.click('#tour-hud .tour-hud__pause');
      await page.waitFor("document.querySelector('#tour-hud .tour-hud__count').textContent === '2/17'", { what: 'the second stop' });

      await page.click('#tour-hud .tour-hud__stop');
      await page.waitFor("document.getElementById('tour-hud').hidden", { what: 'the tour bar to go' });
    } finally {
      if ((await centerAction('explorer', 'localities-tour')).active) await useCommand('explorer', 'localities-tour');
    }
    assert.equal(await found(), before, 'walking past places finds none of them');
  });

  test('the tour button offers the tour taken last', async () => {
    const label = () => page.run("document.getElementById('tour-btn').textContent");
    try {
      await useCommand('explorer', 'localities-tour');
      await useCommand('explorer', 'localities-tour');
      assert.equal(await label(), '▶ Tour des localités');
      // The button is hidden in the plain map view, where the Center runs the tours: click it in code.
      await page.run("document.getElementById('tour-btn').click()");
      assert.equal((await centerAction('explorer', 'localities-tour')).active, true);
    } finally {
      if ((await centerAction('explorer', 'localities-tour')).active) await useCommand('explorer', 'localities-tour');
      await useCommand('explorer', 'guided-tour');
      await useCommand('explorer', 'guided-tour');
    }
    assert.equal(await label(), '▶ Tour guidé');
  });
});

describe('switches', { timeout: 90000 }, () => {
  test('the labels hide from the Center and come back with the L key', async () => {
    assert.equal((await centerAction('world', 'labels')).active, true);
    await useCommand('world', 'labels');
    assert.equal(await labelsOpacity(), '0');
    assert.equal((await centerAction('world', 'labels')).active, false);
    await page.run('document.activeElement?.blur()');
    await page.key('l');
    assert.equal(await labelsOpacity(), '1');
    assert.equal((await centerAction('world', 'labels')).active, true);
  });

  test('the sound turns on, the ambience follows the region, and the Center knows', async () => {
    await useCommand('world', 'sound');
    // The render loop tunes the ambience and writes the region on the old button.
    await page.waitFor("document.getElementById('btn-sound').title.startsWith('Ambiance : ')", { what: 'the loop to tune the ambience' });
    assert.equal((await centerAction('world', 'sound')).active, true);
    await useCommand('world', 'sound');
    assert.equal((await centerAction('world', 'sound')).active, false);
  });

  test('the performance readout appears on the backquote key and fills', async () => {
    await page.run('document.activeElement?.blur()');
    await page.key('`');
    assert.equal(await hasClass('#perf-hud', 'is-visible'), true);
    await page.waitFor("/FPS/.test(document.getElementById('perf-hud').textContent)", { what: 'the loop to fill the readout' });
    await page.key('`');
    assert.equal(await hasClass('#perf-hud', 'is-visible'), false);
  });

  test('following Naruto toggles from the button and the F key', async () => {
    await page.click('#btn-follow');
    assert.equal(await attr('#btn-follow', 'aria-pressed'), 'true');
    await page.run('document.activeElement?.blur()');
    await page.key('f');
    assert.equal(await attr('#btn-follow', 'aria-pressed'), 'false');
  });

  test('photo, sharingan and memoir keys toggle their look', async () => {
    await page.run('document.activeElement?.blur()');
    for (const [name, look] of [['p', 'photo-mode'], ['v', 'sharingan'], ['m', 'memoir']]) {
      await page.key(name);
      assert.equal(await hasClass('body', look), true, `${name} turns ${look} on`);
      await page.key(name);
      assert.equal(await hasClass('body', look), false, `${name} turns ${look} off`);
    }
  });

  test('the quality commands choose a tier', async () => {
    await useCommand('world', 'quality-eco');
    assert.equal((await centerAction('world', 'quality-eco')).active, true);
    assert.equal(await attr('#quality-control', 'data-resolved'), 'ECO');
    await useCommand('world', 'quality-auto');
    assert.equal((await centerAction('world', 'quality-auto')).active, true);
    assert.equal((await centerAction('world', 'quality-eco')).active, false);
  });
});

describe('quest', { timeout: 200000 }, () => {
  test('the quest remembers what was found, shows it in the Center, and resets', async () => {
    await page.run("localStorage.setItem('naruto.quest', '[1,2]')");
    await page.open();
    assert.equal((await centerAction('explorer', 'bijuu-quest')).state, '2/9');
    await useCommand('explorer', 'bijuu-quest');
    await page.waitFor("document.getElementById('quest-panel').textContent.includes('2 / 9 trouvés')");
    await page.click('#quest-reset');
    await page.waitFor("document.getElementById('quest-panel').textContent.includes('0 / 9 trouvés')");
    assert.equal(await page.run("localStorage.getItem('naruto.quest')"), '[]');
    assert.equal((await centerAction('explorer', 'bijuu-quest')).state, '0/9');
  });
});

describe('arrow keys', { timeout: 90000 }, () => {
  test('the arrows walk from place to place, in the direction of the screen', async () => {
    await page.open('?phase=all&loc=konoha');
    await page.run('document.activeElement?.blur()');
    // A major village opened from the address is shown close up, where the arrows walk its
    // landmarks; Escape goes back to the map, where they walk the places.
    await page.key('Escape');
    const title = () => text('#dossier-title');
    assert.equal(await title(), await world("LOCATIONS.find((l) => l.id === 'konoha').name"));
    // From Konoha, the Iron country lies north on the map, which is up the screen.
    await page.key('ArrowUp');
    await page.waitFor("localStorage.getItem('naruto.loc') !== 'konoha'", { what: 'a place to the north of Konoha' });
    const north = await page.run("localStorage.getItem('naruto.loc')");
    // The dossier swaps its text after a short crossfade, so it is waited for.
    const name = await world(`LOCATIONS.find((l) => l.id === ${JSON.stringify(north)}).name`);
    await page.waitFor(`document.getElementById('dossier-title').textContent === ${JSON.stringify(name)}`, { what: `the dossier of ${name}` });
    assert.ok(await world(`LOCATIONS.find((l) => l.id === ${JSON.stringify(north)}).z > LOCATIONS.find((l) => l.id === 'konoha').z`), 'the arrow up went north');
    // And back: down returns to a place south of that one, not further north.
    await page.key('ArrowDown');
    await page.waitFor(`localStorage.getItem('naruto.loc') !== ${JSON.stringify(north)}`, { what: 'a place south of it' });
    assert.ok(await world(`LOCATIONS.find((l) => l.id === localStorage.getItem('naruto.loc')).z < LOCATIONS.find((l) => l.id === ${JSON.stringify(north)}).z`));
    await page.waitFor("document.getElementById('dossier').getAttribute('aria-live') === 'polite'");
  });

  test('the arrows leave a field and a palette alone', async () => {
    await page.open('?phase=all&loc=konoha');
    await page.key('k', { ctrl: true });
    await page.waitFor("getComputedStyle(document.getElementById('cmdk')).visibility === 'visible'", { what: 'the palette' });
    await page.key('ArrowDown');
    assert.equal(await page.run("localStorage.getItem('naruto.loc')"), 'konoha');
    await page.key('Escape');
  });
});

describe('journal', { timeout: 60000 }, () => {
  test('the Carnet names what was found and only hints at what was not', async () => {
    await page.run("localStorage.setItem('naruto.discovered', JSON.stringify(['konoha']))");
    await page.open();
    await openCenter('journal');
    const panel = "document.querySelector('[data-center-panel=\"journal\"]')";
    await page.waitFor(`${panel}.querySelector('[data-journal-place=\"konoha\"]')`, { what: 'Konoha among the places found' });
    const hints = await page.run(`[...${panel}.querySelectorAll('.journal__unknown')].map((el) => el.textContent)`);
    assert.ok(hints.length >= 20, `a hint for each place not found (${hints.length})`);
    assert.ok(hints.includes('Un lieu des petits pays, au sud de Konoha · arc « Tsunade », épisodes 81–100'), 'Tanzaku is hinted at');
    // The name of a place not found stays out of the page, whatever its hint says.
    // (A nation is a heading of the page, and the kind of a place is in every hint: neither is a name given away.)
    const names = await world("LOCATIONS.filter((l) => ['major', 'minor', 'battle'].includes(l.kind) && l.id !== 'konoha' && !LOCATIONS.some((o) => o.nation === l.name) && !/champ de bataille/i.test(l.name)).map((l) => l.name)");
    const text = await page.run(`${panel}.textContent`);
    for (const name of names) assert.ok(!text.includes(name), `${name} is not given away`);
    await closeCenter();
    await page.run("localStorage.removeItem('naruto.discovered')");
  });
});

describe('share the view', { timeout: 120000 }, () => {
  /* The page cannot be asked what the clipboard holds without a permission, so
     the write is caught instead. */
  const catchClipboard = () => page.run("window.__copied = null; navigator.clipboard.writeText = async (text) => { window.__copied = text; }");

  test('the link carries the phase, the place and the camera, and opens on the same shot', async () => {
    await page.open('?phase=all&loc=tanzaku&cam=10,0,-20,40,35,60');
    await catchClipboard();
    // The shot is restored once the opening sweep is over; until then the camera
    // is elsewhere, so seeing it in the link is seeing it restored.
    const link = await page.waitFor(`(() => {
      document.getElementById('btn-share').click();
      return /[?&]cam=10,0,-20,40,35,60(&|$)/.test(window.__copied || '') && window.__copied;
    })()`, { timeout: 60000, what: 'the camera of the link to be restored' });
    const params = new URL(link).searchParams;
    assert.equal(params.get('loc'), 'tanzaku');
    assert.equal(params.get('phase'), 'all');
    assert.equal(await text('#dossier-title'), await world("LOCATIONS.find((l) => l.id === 'tanzaku').name"));
    // The address bar follows the place, not the camera.
    assert.doesNotMatch(await search(), /cam=/);
    assert.match(await text('#share-toast'), /Lien copié/);
  });

  test('the Center command gives the same link as the button', async () => {
    await catchClipboard();
    await useCommand('explorer', 'share-view');
    await page.waitFor('window.__copied', { what: 'the link from the Center command' });
    assert.match(await page.run('window.__copied'), /[?&]loc=tanzaku(&|$)/);
  });

  test('a village open close up is shared by its place alone', async () => {
    await page.open('?phase=all&loc=konoha');
    await page.waitFor("document.body.classList.contains('village-focus')", { timeout: 60000, what: 'the village to open close up' });
    await catchClipboard();
    await page.run("document.getElementById('btn-share').click()");
    await page.waitFor('window.__copied');
    const link = new URL(await page.run('window.__copied'));
    assert.equal(link.searchParams.get('loc'), 'konoha');
    assert.equal(link.searchParams.has('cam'), false);
  });

  test('a card with the name of the place is made, and saved when nothing can share it', async () => {
    await page.open('?phase=all&loc=tanzaku');
    await page.run(`window.__card = null;
      navigator.canShare = () => false;
      HTMLAnchorElement.prototype.click = function () { window.__card = { href: this.href, name: this.download }; };`);
    await useCommand('create', 'share-card');
    await page.waitFor('window.__card', { timeout: 20000, what: 'the card to be saved' });
    assert.match(await page.run('window.__card.name'), /^odyssee-tanzaku-.*\.png$/);
    const card = await page.run(`await (async () => {
      const blob = await (await fetch(window.__card.href)).blob();
      const image = new Image();
      image.src = URL.createObjectURL(blob);
      await image.decode();
      return { type: blob.type, width: image.naturalWidth, height: image.naturalHeight };
    })()`);
    assert.equal(card.type, 'image/png');
    assert.ok(card.width > 200 && card.height > 200, `the card is a real picture (${card.width}x${card.height})`);
    await page.open();
  });
});

describe('sculpted beasts', { timeout: 120000 }, () => {
  test('the fox from Blender stands in for the drawn one when the address asks for it', async () => {
    await page.open('?phase=all&sculpt=1');
    await page.waitFor('window.NarutoBeastAssets', { what: 'the sculpted beasts' });
    assert.deepEqual(await page.run('window.NarutoBeastAssets.placed'), [9]);
    await page.open();
    await page.waitFor('window.NarutoBeastAssets', { what: 'the beast list' });
    assert.deepEqual(await page.run('window.NarutoBeastAssets.placed'), []);
  });
});

test('nothing was reported in the console along the way', () => {
  assert.deepEqual(page.errors, []);
});
