// Checks Back, Forward and X on the landing page in a real browser: they open and close the
// project panels and the commercial without leaving the site or undoing each other. Then checks
// that the retainer calculator fits a phone and adds up.
//
// Run: node .github/check-back.mjs   (no install needed; uses the Chrome on this computer, hidden
// and muted, and skips if there isn't one. Set CHROME to use another browser.)

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const chromePath = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find((p) => p && existsSync(p));
if (!chromePath) {
  console.log('SKIPPED: Back and Forward were not checked, because Chrome is not on this computer.');
  process.exit(0);
}

const types = { html: 'text/html', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', mp4: 'video/mp4', css: 'text/css', js: 'text/javascript' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(req.url.split('?')[0]));
  if (path === '/elsewhere') { res.setHeader('content-type', 'text/html'); res.end('<title>Another site</title>'); return; }
  try {
    const body = readFileSync(join(root, path === '/' ? 'index.html' : path));
    res.setHeader('content-type', types[path === '/' ? 'html' : path.split('.').pop()] ?? 'application/octet-stream');
    res.end(body);
  } catch { res.statusCode = 404; res.end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const site = `http://127.0.0.1:${server.address().port}`;

const profile = mkdtempSync(join(tmpdir(), 'check-back-'));
const chrome = spawn(chromePath, ['--headless=new', '--mute-audio', '--no-first-run', '--remote-debugging-pipe',
  `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let nextId = 0, buffer = '';
const waiting = new Map();
chrome.stdio[4].setEncoding('utf8').on('data', (chunk) => {
  const parts = (buffer + chunk).split('\0');
  buffer = parts.pop();
  for (const part of parts) {
    const message = JSON.parse(part);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  }
});
const send = (method, params = {}, sessionId) => new Promise((done, fail) => {
  const id = ++nextId;
  waiting.set(id, (m) => (m.error ? fail(new Error(`${method}: ${m.error.message}`)) : done(m.result)));
  chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
});
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

let session;
async function run(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate',
    { expression, returnByValue: true, userGesture: true }, session);
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}
// What a visitor sees: 'elsewhere', 'page', a project's title, and '+ commercial' when it's playing on top.
// Says so too if a long panel has squashed its round X button.
const LOOK = `(() => {
  if (location.pathname === '/elsewhere') return 'elsewhere';
  if (document.readyState !== 'complete' || typeof projects === 'undefined') return 'loading';
  const open = pPanel.classList.contains('open');
  const title = open ? Object.keys(projects).find((k) => projects[k].title === document.getElementById('pTitle').innerHTML
    || projects[k].kicker === document.getElementById('pKicker').textContent && '#' + k === location.hash) : 'page';
  const squashed = open && pClose.offsetWidth !== pClose.offsetHeight ? ' with a squashed X' : '';
  return title + squashed + (videoOverlay.classList.contains('open') ? ' + commercial' : '');
})()`;

const problems = [];
let checks = 0;
// steps: [what the visitor does, the script that does it, what they should see]
async function visit(name, address, steps) {
  const { targetId } = await send('Target.createTarget', { url: `${site}/elsewhere` });
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId, flatten: true }));
  // Let the first page settle, or its own loading can cancel the trip to the site.
  for (let i = 0; i < 300; i++) {
    if (await run(`location.pathname === '/elsewhere' && document.readyState === 'complete'`).catch(() => false)) break;
    await pause(50);
  }
  for (const [what, script, expected] of [['arrive', `location.href = '${site}/${address}'`, null], ...steps]) {
    await run(script);
    let seen;
    // Wait for the answer, then make sure it stays that way.
    for (let i = 0; i < (expected ? 60 : 300); i++) {
      await pause(50);
      seen = await run(LOOK).catch(() => 'loading');
      if (expected ? seen === expected : seen !== 'loading' && seen !== 'elsewhere') break;
    }
    await pause(120);
    seen = await run(LOOK).catch(() => 'loading');
    if (!expected) {
      if (seen === 'loading' || seen === 'elsewhere') throw new Error(`${name}: the page didn't load.`);
      continue;
    }
    checks++;
    if (seen !== expected) { problems.push(`${name}: after "${what}" the visitor sees "${seen}", not "${expected}".`); break; }
  }
  await send('Target.closeTarget', { targetId });
}

const back = (expected) => ['Back', 'history.back()', expected];
const forward = (expected) => ['Forward', 'history.forward()', expected];
const tile = (key) => [`open ${key}`, `document.querySelector('[data-project="${key}"]').click()`, key];
const link = (key) => [`follow the link to ${key}`, `document.querySelector('#pLinks a[href="#${key}"]').click()`, key];
const closeProjectX = (expected) => ['X', `document.getElementById('pClose').click()`, expected];
const closeVideoX = (expected) => ['X', 'videoClose.click()', expected];
const playInPanel = ['play the commercial', `document.querySelector('#pLinks a[href="#commercial"]').click()`, 'resilife + commercial'];
const playTile = ['play the commercial', `document.querySelector('.tile-video').click()`, 'page + commercial'];
const reload = (expected) => ['reload', 'location.reload()', expected];

try {
  await visit('Commercial in ResiLife', '', [tile('resilife'), playInPanel, back('resilife'), forward('resilife + commercial'),
    back('resilife'), back('page'), back('elsewhere')]);
  await visit('Commercial in ResiLife, closed with X', '', [tile('resilife'), playInPanel, back('resilife'),
    forward('resilife + commercial'), closeVideoX('resilife'), closeProjectX('page'), back('elsewhere')]);
  await visit('Commercial tile', '', [playTile, back('page'), forward('page + commercial'), back('page'),
    forward('page + commercial'), closeVideoX('page'), back('elsewhere')]);
  await visit('Two steps at once', '', [tile('resilife'), playInPanel, ['Back twice', 'history.go(-2)', 'page'],
    ['Forward twice', 'history.go(2)', 'resilife + commercial'], back('resilife'), closeProjectX('page'), back('elsewhere')]);
  await visit('Reload with the commercial open', '', [tile('resilife'), playInPanel, reload('resilife + commercial'),
    ['check that it is quiet', 'if (!videoPlayer.paused) videoClose.click()', 'resilife + commercial'],
    back('resilife'), closeProjectX('page'), back('elsewhere')]);
  await visit('Link to a project while the commercial tile plays', '', [playTile,
    ['go to /#forge', `location.hash = 'forge'`, 'forge'], closeProjectX('page'), back('elsewhere')]);
  await visit('Shared MONTRA link, on to LIDI, X', '#montra', [link('lidi'), closeProjectX('page'), back('elsewhere')]);
  await visit('Shared MONTRA link, on to LIDI, X, Forward', '#montra', [link('lidi'), closeProjectX('page'),
    forward('lidi'), closeProjectX('page'), back('elsewhere')]);
  await visit('Shared MONTRA link, on to LIDI, Back', '#montra', [link('lidi'), back('montra'), closeProjectX('page'), back('elsewhere')]);
  await visit('Shared ResiLife link, commercial', '#resilife', [playInPanel, back('resilife'),
    forward('resilife + commercial'), closeVideoX('resilife'), closeProjectX('page'), back('elsewhere')]);
  await visit('MONTRA tile, on to LIDI, X', '', [tile('montra'), link('lidi'), closeProjectX('page'), back('elsewhere')]);
  await visit('MONTRA tile, on to LIDI, Back', '', [tile('montra'), link('lidi'), back('montra'), back('page'),
    forward('montra'), forward('lidi'), closeProjectX('page'), back('elsewhere')]);
  await visit('FAQ, then a project', '#faq', [tile('forge'), closeProjectX('page'), back('elsewhere')]);
  await visit('Filter link with a project open', '', [tile('forge'),
    ['go to /#hardware', `location.hash = 'hardware'`, 'page'], tile('mach1'), closeProjectX('page'), back('forge'), back('page')]);

  // The retainer calculator on a small phone: it fits the screen, its buttons suit a finger, and it adds up.
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId, flatten: true }));
  await send('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 2, mobile: true }, session);
  await run(`location.href = '${site}/retainer-quote.html'`);
  for (let i = 0; i < 300; i++) {
    if (await run(`location.pathname === '/retainer-quote.html' && document.readyState === 'complete'`).catch(() => false)) break;
    await pause(50);
  }
  const calculator = await run(`(() => {
    const total = () => document.getElementById('total').textContent;
    const found = {};
    const start = total();
    document.querySelector('[data-months="3"]').click();
    const three = total();
    ['async', 'summaries', 'report'].forEach((id) => document.getElementById(id).click());
    found.totals = [start, three, total()].join(' ');
    found.width = innerWidth + ' ' + document.documentElement.scrollWidth;
    // Text can spill out of a button or the price bar without widening the page.
    found.spills = [...document.querySelectorAll('.opt, .addon-row, .footer-bar')].filter((el) => el.scrollWidth > el.clientWidth + 1).length;
    found.small = [...document.querySelectorAll('.opt, .toggle input')].filter((el) => el.offsetHeight < 44).length;
    scrollTo({ top: document.body.scrollHeight, behavior: 'instant' });
    const bar = document.querySelector('.footer-bar').getBoundingClientRect();
    found.hidden = [...document.querySelectorAll('.addon-row')].at(-1).getBoundingClientRect().bottom > bar.top;
    return JSON.stringify(found);
  })()`);
  checks++;
  const wanted = JSON.stringify({ totals: '$950 $2,550 $3,800', width: '320 320', spills: 0, small: 0, hidden: false });
  if (calculator !== wanted) problems.push(`Retainer calculator on a phone: got ${calculator}, not ${wanted}.`);
  await send('Target.closeTarget', { targetId });
} catch (err) {
  problems.push(`The check itself stopped: ${err.message}`);
} finally {
  const gone = new Promise((done) => chrome.once('exit', done));
  chrome.kill();
  await Promise.race([gone, pause(3000)]);
  server.closeAllConnections();
  server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}

if (problems.length) {
  console.error('Something on the site does not work as a visitor expects:\n');
  for (const p of problems) console.error('- ' + p);
  process.exit(1);
}
console.log(`OK: Back, Forward and X do what a visitor expects, and the retainer calculator works on a phone (${checks} checks).`);
