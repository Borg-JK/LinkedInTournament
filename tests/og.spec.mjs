// tests/og.spec.mjs — the OG Tournament, end to end against the emulators:
// hidden from everyone else, claimed by Borg on first visit, loaded from
// the old site's real *_data.json files, shown with the tournament views,
// and opened to one more person and closed again.
//
// Runs with the regression suite (npm run test:regression), before it.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OOB_URL = 'http://127.0.0.1:9099/emulator/v1/projects/demo-lt/oobCodes';
const FROZEN_NOW = new Date('2026-10-13T12:00:00+02:00');
const DATA_FILES = ['queens', 'tango', 'mini', 'zip', 'patches', 'wend', 'sumbreak'].map(g => path.resolve(`${g}_data.json`));

// What the page should say about those files, read from them: they grow
// with each newer chat export, so nothing here is pinned to a date.
const LABELS = { queens: 'Queens', tango: 'Tango', mini: 'Mini Sudoku', zip: 'Zip', patches: 'Patches', wend: 'Wend', sumbreak: 'Sumbreak' };
const fmtDay = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const GAME_ENDS = Object.fromEntries(DATA_FILES.map((file, i) => {
  const dates = Object.values(JSON.parse(fs.readFileSync(file, 'utf8'))).flat().map(e => e.date).sort();
  return [Object.keys(LABELS)[i], dates[dates.length - 1]];
}));
const DATA_END = Object.values(GAME_ENDS).sort().at(-1);
const listLabels = ids => (ids.length > 1 ? `${ids.slice(0, -1).map(g => LABELS[g]).join(', ')} and ${LABELS[ids.at(-1)]}` : LABELS[ids[0]]);
// The subtitle's sentence(s) for games that end before \`end\`, grouped by day,
// e.g. "Tango, Mini Sudoku and Zip stop on 18 September. Patches stops on 25 December."
const stopSentences = (ends, end) => {
  const byDay = {};
  for (const g of Object.keys(LABELS)) if (ends[g] < end) (byDay[ends[g]] ||= []).push(g);
  return Object.keys(byDay).sort().map(day => `${listLabels(byDay[day])} ${byDay[day].length > 1 ? 'stop' : 'stops'} on ${fmtDay(day).replace(/ \d{4}$/, '')}.`).join(' ');
};

async function oobLinkFor(email) {
  const res = await fetch(OOB_URL);
  const { oobCodes = [] } = await res.json();
  const mine = oobCodes.filter(c => c.email === email && c.requestType === 'EMAIL_SIGNIN');
  if (mine.length === 0) throw new Error(`No sign-in link issued for ${email}`);
  return mine[mine.length - 1].oobLink;
}

async function signedIn(browser, email) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.clock.setFixedTime(FROZEN_NOW);
  const page = await context.newPage();
  page.on('pageerror', err => console.log(`[pageerror ${page.url()}] ${err.message}`));
  await page.goto('/signin');
  await page.fill('#email', email);
  await page.locator('form:has(#email) button[type="submit"]').click();
  await page.waitForSelector('#pastedLink');
  await page.fill('#pastedLink', await oobLinkFor(email));
  await page.locator('form:has(#pastedLink) button[type="submit"]').click();
  await page.waitForURL(u => !new URL(u).pathname.startsWith('/signin'), { timeout: 60_000 });
  return { context, page };
}

const ogTab = page => page.locator('.shell-sidebar').getByRole('link', { name: 'OG Tournament' });

test('the OG Tournament: private, imported, shared and unshared', async ({ browser }) => {
  const ana = await signedIn(browser, 'ana@test.local');
  const borg = await signedIn(browser, 'borg@test.local');

  // Ana hasn't been let in: no tab, and the page says it's private.
  await ana.page.goto('/');
  await expect(ana.page.locator('.shell-sidebar').getByRole('link', { name: 'Feed' })).toBeVisible();
  await expect(ogTab(ana.page)).toHaveCount(0);
  await ana.page.goto('/og');
  await expect(ana.page.getByRole('heading', { name: "This one's private" })).toBeVisible();

  // Borg's first visit claims it and asks for the old files.
  await borg.page.goto('/');
  await ogTab(borg.page).click();
  await expect(borg.page).toHaveURL(/\/og$/);
  await expect(borg.page.getByRole('heading', { name: 'Bring in the old data' })).toBeVisible();
  await borg.page.getByTestId('og-import').setInputFiles(DATA_FILES);

  // The archive opens in the tournament views.
  await expect(borg.page.locator('.tournament-title')).toHaveText('The OG Tournament');
  await expect(borg.page.locator('.tournament-sub')).toContainText(`1 January 2026 to ${fmtDay(DATA_END)}`);
  // Games that stopped before the last day are named, with where they stop
  // (Queens runs on past the others in the newer chat export).
  const stops = stopSentences(GAME_ENDS, DATA_END);
  if (stops) await expect(borg.page.locator('.tournament-sub')).toContainText(stops);
  const tabs = borg.page.locator('.tournament-section-tabs');
  for (const label of ['Standings', 'Hall of Fame', 'Battle', 'Scoring', 'Year winner', 'Who can see this']) {
    await expect(tabs.getByRole('button', { name: label })).toBeVisible();
  }
  await expect(tabs.getByRole('button', { name: 'Chat' })).toHaveCount(0);
  // Standings open on the latest month; September has everyone.
  const board = borg.page.locator('.leaderboard-card').first();
  await expect(board).toContainText('Borg Knijnenburg');
  await borg.page.locator('.editorial-controls select.editorial-select').first().selectOption('2026-09');
  await expect(board).toContainText('Igor');

  await tabs.getByRole('button', { name: 'Hall of Fame' }).click();
  await expect(borg.page.locator('.editorial')).toContainText('January');
  await expect(borg.page.locator('.editorial')).toContainText('September');

  // The year winner: the top of the year table, with a winner for every game.
  await tabs.getByRole('button', { name: 'Year winner' }).click();
  await expect(borg.page.locator('.og-year-eyebrow')).toHaveText(/^2026 champions?$/);
  const firstRow = borg.page.locator('.og-year-table tbody tr').first();
  await expect(firstRow.locator('.rank-badge')).toHaveText('1');
  const champion = (await firstRow.locator('.player-name-cell').innerText()).trim();
  await expect(borg.page.locator('.og-year-name')).toContainText(champion);
  await expect(borg.page.locator('.og-year-champ')).toContainText(`Counted up to ${fmtDay(DATA_END).replace(/ \d{4}$/, '')}`);
  await expect(borg.page.locator('.og-year-table thead th')).toHaveCount(Object.keys(LABELS).length + 3);
  const gameRows = borg.page.locator('.og-year-games li');
  await expect(gameRows).toHaveCount(Object.keys(LABELS).length);
  for (const label of Object.values(LABELS)) await expect(gameRows.filter({ hasText: label }).locator('.player-chip')).toHaveCount(1);

  // Let Ana in.
  await tabs.getByRole('button', { name: 'Who can see this' }).click();
  await expect(borg.page.getByText('Nobody else yet.')).toBeVisible();
  await borg.page.getByLabel('Username to let in').fill('nobody-by-this-name');
  await borg.page.getByRole('button', { name: 'Let in' }).click();
  await expect(borg.page.locator('.og-message-error')).toContainText('Nobody is called');
  await borg.page.getByLabel('Username to let in').fill('ana');
  await borg.page.getByRole('button', { name: 'Let in' }).click();
  await expect(borg.page.locator('[data-snap="og:viewer"]')).toHaveText(['AnaRemove']);

  // Picking only a Queens file updates Queens and keeps the other games.
  borg.page.once('dialog', d => {
    expect(d.message()).toContain('Update Queens with these files');
    expect(d.message()).toContain('Tango, Mini Sudoku, Zip, Patches, Wend and Sumbreak stay as they are.');
    d.accept();
  });
  await borg.page.getByTestId('og-import').setInputFiles({
    name: 'queens_data.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ Newcomer: [{ date: '2026-12-31', time_seconds: 20 }] })),
  });
  await expect(borg.page.locator('.og-import .og-message')).toContainText('Updated Queens:');
  await expect(borg.page.locator('.tournament-sub')).toContainText(`1 January 2026 to ${fmtDay('2026-12-31')}`);
  await expect(borg.page.locator('.tournament-sub')).toContainText(stopSentences({ ...GAME_ENDS, queens: '2026-12-31' }, '2026-12-31'));

  // Ana sees the tab and the history, but can't manage it.
  await ana.page.goto('/');
  await ogTab(ana.page).click();
  await expect(ana.page.locator('.tournament-title')).toHaveText('The OG Tournament');
  await expect(ana.page.locator('.tournament-section-tabs').getByRole('button', { name: 'Who can see this' })).toHaveCount(0);
  await ana.page.locator('.tournament-section-tabs').getByRole('button', { name: 'Year winner' }).click();
  await expect(ana.page.locator('.og-year-name')).not.toBeEmpty();

  // And out again.
  borg.page.once('dialog', d => d.accept());
  await borg.page.getByRole('button', { name: 'Remove Ana' }).click();
  await expect(borg.page.getByText('Nobody else yet.')).toBeVisible();
  await ana.page.goto('/og');
  await expect(ana.page.getByRole('heading', { name: "This one's private" })).toBeVisible();
  await expect(ogTab(ana.page)).toHaveCount(0);

  await ana.context.close();
  await borg.context.close();
});
