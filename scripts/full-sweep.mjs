/* Full sweep: drives every screen of every surface (desktop portal, mobile
   portal, tech app, customer app, sales app) and reports crashes, console
   errors, blank renders, error-boundary fallbacks and horizontal overflow.
   Run after `npm run build`:   node scripts/full-sweep.mjs
   Writes a JSON report to $SWEEP_OUT (default: ./sweep-report.json). */
import { chromium, devices } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, statSync, writeFileSync } from 'fs';
import { join, extname, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json' };
function serve(dir, port) {
  return new Promise(r => {
    const s = createServer((req, res) => {
      let p = join(dir, decodeURIComponent(req.url.split('?')[0].split('#')[0]));
      if (!existsSync(p) || statSync(p).isDirectory()) {
        const idx = join(p, 'index.html');
        p = existsSync(idx) ? idx : join(dir, 'index.html');
      }
      res.setHeader('Content-Type', MIME[extname(p)] || 'application/octet-stream');
      res.end(readFileSync(p));
    }).listen(port, () => r(s));
  });
}

const IGNORE = [/Failed to load resource/i, /net::ERR/i, /favicon/i, /tile\.openstreetmap|basemaps|tiles?\./i, /googleapis|gstatic/i, /Supabase not configured/i, /WebGL/i, /tfjs|tensorflow/i, /getUserMedia|NotAllowedError|Permission/i];
const keep = t => !IGNORE.some(r => r.test(t));

const report = { desktop: [], mobile: [], tech: [], customer: [], sales: [] };
const browser = await chromium.launch(existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});

async function check(page, errs, before) {
  return page.evaluate(() => {
    const body = document.body.innerText || '';
    const vw = document.documentElement.clientWidth;
    // Elements poking past the right edge of the viewport (layout glitch).
    const over = [];
    for (const el of document.querySelectorAll('body *')) {
      if (over.length >= 4) break;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 2 && r.left < vw) {
        // ignore things inside a horizontally scrollable container
        let p = el.parentElement, clipped = false;
        while (p && p !== document.body) {
          const cs = getComputedStyle(p);
          if (/(auto|scroll|hidden|clip)/.test(cs.overflowX)) { clipped = true; break; }
          p = p.parentElement;
        }
        if (!clipped) over.push((el.className && String(el.className).slice(0, 40)) || el.tagName);
      }
    }
    return {
      len: body.trim().length,
      notLoaded: /Screen module not loaded|is not defined|Something went wrong|Can't find variable/i.test(body),
      boundary: (body.match(/(Something went wrong[^\n]{0,120}|[A-Za-z]+ is not defined[^\n]{0,60})/) || [])[0] || null,
      docScrollX: document.documentElement.scrollWidth > vw + 2,
      over,
    };
  });
}

const SHOTS = process.env.SWEEP_SHOTS;
let shotN = 0;
async function shot(page, bucket, id) {
  if (!SHOTS) return;
  const f = `${SHOTS}/${bucket}-${String(shotN++).padStart(3, '0')}-${id.replace(/[^\w-]+/g, '_').slice(0, 40)}.png`;
  await page.screenshot({ path: f }).catch(() => {});
}
function record(bucket, id, res, errs) {
  const issues = [];
  if (res.len < 60) issues.push('blank');
  if (res.notLoaded) issues.push('crash-text: ' + res.boundary);
  if (res.docScrollX) issues.push('page scrolls sideways: ' + res.over.join(', '));
  if (errs.length) issues.push(...errs.map(e => 'err: ' + e));
  if (issues.length) report[bucket].push({ id, issues });
}

async function newPage(opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e.message).slice(0, 220)));
  page.on('console', m => { if (m.type() === 'error' && keep(m.text())) errs.push(m.text().slice(0, 220)); });
  return { ctx, page, errs };
}

// ── Desktop portal ──
const portal = await serve(join(ROOT, 'apps/portal/dist'), 4190);
{
  const { ctx, page, errs } = await newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:4190/?desktop=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const ids = await page.evaluate(() => {
    const a = new Set();
    (window.NAV_GROUPS || []).forEach(g => (g.items || []).forEach(i => a.add(i.id)));
    Object.keys(window.WORKSPACE_OF || {}).forEach(k => a.add(k));
    Object.keys(window.NAV_LEGACY_IDS || {}).forEach(k => a.add(k));
    (window.NAV_WORKSPACES || []).forEach(w => { (w.screens || []).forEach(k => a.add(k)); (w.tabs || []).forEach(t => a.add(t.screen)); });
    return [...a];
  });
  const src = readFileSync(join(ROOT, 'apps/portal/src/desktop.jsx'), 'utf8');
  const sl = src.slice(src.indexOf('const SCREEN_LIST = ['), src.indexOf('];', src.indexOf('const SCREEN_LIST = [')));
  for (const m of sl.matchAll(/'([\w-]+)'/g)) if (m[1] !== 'login' && !ids.includes(m[1])) ids.push(m[1]);
  console.log('desktop screens:', ids.length);
  for (const id of ids) {
    const n = errs.length;
    await page.evaluate(i => window.__shieldNav && window.__shieldNav(i), id).catch(e => errs.push(String(e)));
    await page.waitForTimeout(400);
    const res = await check(page);
    record('desktop', id, res, errs.slice(n));
    await shot(page, 'desktop', id);
    // Click each in-page tab (rows of 3+ short sibling buttons) and re-check.
    const tabCount = await page.evaluate(() => {
      const rows = new Set();
      document.querySelectorAll('main button, [class*=workspace] button').forEach(b => {
        const par = b.parentElement; if (!par) return;
        const sib = [...par.children].filter(c => c.tagName === 'BUTTON' && c.offsetParent && c.innerText.trim().length > 1 && c.innerText.trim().length < 24);
        if (sib.length >= 3 && sib.length <= 12) rows.add(par);
      });
      let k = 0; window.__sweepTabs = [];
      rows.forEach(r => [...r.children].forEach(c => { if (c.tagName === 'BUTTON' && c.offsetParent) { c.dataset.sweepTab = k++; window.__sweepTabs.push(c.innerText.trim().slice(0, 20)); } }));
      return Math.min(k, 30);
    });
    for (let t = 0; t < tabCount; t++) {
      const m = errs.length;
      const label = await page.evaluate(t => { const b = document.querySelector(`[data-sweep-tab="${t}"]`); if (!b || !b.offsetParent) return null; b.click(); return window.__sweepTabs[t]; }, t);
      if (!label) continue;
      await page.waitForTimeout(250);
      const r2 = await check(page);
      record('desktop', `${id} › ${label}`, r2, errs.slice(m));
      await page.keyboard.press('Escape');
    }
  }
  // also a laptop-sized pass for overflow
  await page.setViewportSize({ width: 1280, height: 760 });
  for (const id of ids) {
    await page.evaluate(i => window.__shieldNav && window.__shieldNav(i), id).catch(() => {});
    await page.waitForTimeout(150);
    const res = await check(page);
    if (res.docScrollX) report.desktop.push({ id: id + ' @1280', issues: ['page scrolls sideways: ' + res.over.join(', ')] });
  }
  await ctx.close();
}

// ── Mobile portal ──
{
  const { ctx, page, errs } = await newPage({ ...devices['iPhone 13'] });
  await page.goto('http://localhost:4190/?mobile=1', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const ids = await page.evaluate(() => {
    const a = new Set();
    (window.NAV_GROUPS || []).forEach(g => (g.items || []).forEach(i => a.add(i.id)));
    Object.keys(window.M_NATIVE || {}).forEach(k => a.add(k));
    (window.M_NATIVE_IDS || []).forEach(k => a.add(k));
    Object.keys(window.M_OPS5 || {}).forEach(k => a.add(k));
    return [...a];
  });
  console.log('mobile screens:', ids.length);
  for (const id of ids) {
    const n = errs.length;
    await page.evaluate(i => localStorage.setItem('st2:screen-portal-m', i), id);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const res = await check(page);
    record('mobile', id, res, errs.slice(n));
    await shot(page, 'mobile', id);
  }
  await ctx.close();
}
portal.close();

// ── Tech + customer + sales ──
const apps = [
  ['tech', 'apps/tech/dist', 4191, devices['iPhone 13'], 'tech', ['today', 'schedule', 'search', 'request', 'devices', 'photos', 'capture', 'punch', 'truck', 'route', 'voice', 'scanner', 'ar', 'sync', 'upsell', 'safety', 'skills', 'toolbox', 'messages', 'time', 'assets', 'ai', 'more', 'vehicle', 'parts', 'resources', 'jobs']],
  ['customer', 'apps/customer/dist', 4192, { viewport: { width: 1440, height: 900 } }, 'customer', null],
  ['customer', 'apps/customer/dist', 4192, devices['iPhone 13'], 'customer', null, '(phone)'],
  ['sales', 'apps/sales/dist', 4193, devices['iPhone 13'], null, ['/']],
];
for (const [bucket, dir, port, opts, key, list0, suffix = ''] of apps) {
  const srv = await serve(join(ROOT, dir), port);
  const { ctx, page, errs } = await newPage(opts);
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  let list = list0;
  if (!list && bucket === 'customer') {
    const src = readFileSync(join(ROOT, 'apps/customer/src/main.jsx'), 'utf8');
    const block = src.slice(src.indexOf('const screens = {'), src.indexOf('};', src.indexOf('const screens = {')));
    list = [...block.matchAll(/^\s*'?([\w-]+)'?:\s*\(\)/gm)].map(m => m[1]);
  }
  console.log(bucket + suffix, 'screens:', list.length);
  for (const id of list) {
    const n = errs.length;
    if (key) {
      await page.evaluate(([k, i]) => localStorage.setItem('st2:screen-' + k, i), [key, id]);
      await page.reload({ waitUntil: 'networkidle' });
    }
    await page.waitForTimeout(700);
    const res = await check(page);
    record(bucket, id + suffix, res, errs.slice(n));
    await shot(page, bucket + (suffix ? '-phone' : ''), id);
  }
  await ctx.close();
  srv.close();
}

await browser.close();
const out = process.env.SWEEP_OUT || join(ROOT, 'sweep-report.json');
writeFileSync(out, JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) console.log(`${k}: ${v.length} screens with issues`);
