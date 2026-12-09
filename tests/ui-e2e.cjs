// Optional UI walkthrough test (needs: npm i -D playwright && npx playwright install chromium).
// Start the server first (npm start), then: node tests/ui-e2e.cjs
const { chromium, devices } = require('playwright');
const S = require('path').join(__dirname, 'screenshots') + '/'; require('fs').mkdirSync(S, { recursive: true });
const B = 'http://localhost:4000';
const day = (n) => new Date(Date.now() + 330 * 60000 + n * 86400000).toISOString().slice(0, 10);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|fonts|unpkg/.test(m.text())) errs.push(p.url() + ' :: ' + m.text().slice(0, 200)); });
  p.on('pageerror', (e) => errs.push(p.url() + ' :: PAGEERROR ' + e.message.slice(0, 300)));
  const step = async (name, fn) => { try { await fn(); } catch (e) { errs.push('STEP ' + name + ': ' + e.message.split('\n')[0]); await p.screenshot({ path: S + 'fail-' + name + '.png' }); } };
  // booking flow
  await step('booking', async () => {
    await p.goto(`${B}/search?from=Vijayawada&to=Tirupati&date=${day(4)}&pax=1`, { waitUntil: 'networkidle' });
    await p.getByRole('button', { name: 'Select seats' }).first().click();
    await p.waitForSelector('.seat-panel .seat:not([disabled]):not(.aisle)');
    await p.locator('.seat-panel .seat:not([disabled]):not(.aisle)').first().click();
    await p.screenshot({ path: S + 'seats.png' });
    await p.getByRole('button', { name: /^Continue/ }).click();
    await p.waitForURL('**/book/passengers');
    await p.getByLabel('Passenger 1 name').fill('Lakshmi Prasanna');
    await p.getByLabel('Age', { exact: true }).fill('29');
    await p.getByLabel('Gender', { exact: true }).selectOption('F');
    await p.getByLabel('Mobile number').fill('9988776655');
    await p.locator('input[type=checkbox]').last().check();
    await p.waitForTimeout(400);
    await p.screenshot({ path: S + 'passengers.png', fullPage: true });
    await p.getByRole('button', { name: /Continue to payment/ }).click();
    await p.waitForURL('**/book/pay/**');
    await p.waitForTimeout(500);
    await p.screenshot({ path: S + 'pay.png', fullPage: true });
    await p.getByRole('button', { name: /^Pay / }).click();
    await p.waitForURL('**/ticket/**', { timeout: 15000 });
    await p.waitForTimeout(600);
    await p.screenshot({ path: S + 'ticket.png', fullPage: true });
  });
  const visit = async (path, name, full) => { await step(name, async () => { await p.goto(B + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(600); await p.screenshot({ path: S + name + '.png', fullPage: !!full }); }); };
  for (const [path, name] of [['/ticket-status', 'status'], ['/cancel', 'cancel'], ['/gallery', 'gallery'], ['/women', 'women'], ['/bus-pass', 'buspass'], ['/tourism', 'tourism'], ['/tourism/araku', 'araku'], ['/mitra', 'mitra'], ['/help', 'help'], ['/contact', 'contact'], ['/about', 'about'], ['/privacy', 'privacy'], ['/terms', 'terms'], ['/grievance', 'grievance'], ['/account', 'account'], ['/wallet', 'wallet-out'], ['/timetable?kind=city', 'tt-city']]) await visit(path, name, true);
  // status sample click
  await step('statusSample', async () => { await p.goto(B + '/ticket-status', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Waiting list' }).click(); await p.getByRole('button', { name: /Check status/ }).click(); await p.waitForTimeout(600); await p.screenshot({ path: S + 'status-wl.png' }); });
  // mitra chat
  await step('mitra', async () => { await p.goto(B + '/mitra', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'తెలుగు' }).click(); await p.getByLabel('Message').fill('విజయవాడ నుండి తిరుపతి బస్సులు'); await p.getByLabel('Send').click(); await p.waitForTimeout(1200); await p.screenshot({ path: S + 'mitra-te.png' }); });
  // account login + wallet + cancel
  await step('account', async () => { await p.goto(B + '/account', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Use demo passenger account' }).click(); await p.getByRole('button', { name: 'Sign in', exact: true }).click(); await p.waitForSelector('text=Namaskaram'); await p.waitForTimeout(500); await p.screenshot({ path: S + 'account.png', fullPage: true }); });
  await visit('/wallet', 'wallet', true);
  await step('cancelflow', async () => { const s = await (await p.request.get(B + '/api/demo/showcase')).json(); await p.goto(B + '/cancel?pnr=' + s.confirmed, { waitUntil: 'networkidle' }); await p.getByLabel('Registered mobile number').fill(s.mobile); await p.getByRole('button', { name: 'Find booking' }).click(); await p.waitForTimeout(600); await p.locator('table input[type=checkbox]').first().check(); await p.waitForTimeout(800); await p.screenshot({ path: S + 'cancel-preview.png', fullPage: true }); });
  // logistics
  for (const [path, name] of [['/logistics', 'lg-home'], ['/logistics/login', 'lg-login'], ['/logistics/enquiry', 'lg-enq'], ['/logistics/help', 'lg-help']]) await visit(path, name, true);
  await step('lgtrack', async () => { const s = await (await p.request.get(B + '/api/demo/showcase')).json(); await visit('/logistics/track?awb=' + s.awbs[0], 'lg-track', true); });
  await step('lglogin', async () => { await p.goto(B + '/logistics/login', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Use demo business' }).click(); await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForURL('**/logistics/business'); await p.waitForTimeout(800); await p.screenshot({ path: S + 'lg-business.png', fullPage: true }); });
  await step('lgbook', async () => { await p.goto(B + '/logistics/book', { waitUntil: 'networkidle' }); await p.waitForTimeout(400); await p.screenshot({ path: S + 'lg-book.png', fullPage: true }); });
  // admin
  await step('admin', async () => { await p.goto(B + '/admin', { waitUntil: 'networkidle' }); await p.getByLabel('Email').fill('admin@apsrtc2.demo'); await p.getByLabel('Password').fill('Admin@2026'); await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForSelector('.kpi'); await p.waitForTimeout(800); await p.screenshot({ path: S + 'admin-dash.png', fullPage: true }); });
  const meta = await (await p.request.get(B + '/api/admin/meta')).json();
  for (const m of meta.modules) await visit('/admin/' + m.key, 'adm-' + m.key, m.key === 'insights');
  await step('admgrv', async () => { await p.goto(B + '/admin/grievances', { waitUntil: 'networkidle' }); await p.locator('tbody tr.clickable').first().click(); await p.waitForTimeout(700); await p.screenshot({ path: S + 'adm-grv-modal.png' }); });
  // mobile
  const m = await b.newContext({ ...devices['iPhone 13'] });
  const mp = await m.newPage();
  mp.on('pageerror', (e) => errs.push('MOBILE ' + e.message));
  for (const [path, name] of [['/', 'm-home'], [`/search?from=Vijayawada&to=Tirupati&date=${day(4)}&pax=1`, 'm-search'], ['/track?service=BNG1_2_ALLAGADDA', 'm-track']]) {
    await mp.goto(B + path, { waitUntil: 'networkidle' }); await mp.waitForTimeout(600); await mp.screenshot({ path: S + name + '.png', fullPage: name === 'm-home' });
    const w = await mp.evaluate(() => document.documentElement.scrollWidth); if (w > 400) errs.push(`MOBILE overflow ${name}: ${w}px`);
  }
  console.log(errs.length ? errs.join('\n') : 'ALL OK');
  await b.close();
})();
