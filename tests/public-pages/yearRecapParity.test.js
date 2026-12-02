/**
 * Your recap page and your /p/ share page show the same numbers (5.60.45).
 *
 * A hand-counted account goes through what the owner page does
 * (computeYearRecap → recapSharePayload → recapDisplay, lib/yearRecapDisplay.js)
 * and what sharing does (the same payload → cleanRecap → renderRecapPage,
 * netlify/functions/lib/yearRecapCard.js). Every line of text the owner page
 * shows from the payload must appear on the share page, word for word.
 *
 *   node tests/public-pages/yearRecapParity.test.js
 */

const assert = require('assert');
const { computeYearRecap } = require('../../lib/yearRecap');
const { recapSharePayload, recapDisplay, DATA_SOURCE_NOTE } = require('../../lib/yearRecapDisplay');
const card = require('../../netlify/functions/lib/yearRecapCard');
const { escapeHtml } = require('../../netlify/functions/lib/publicPageHtml');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    failed += 1;
    console.error(`✗ ${name}\n  ${err.stack || err.message}`);
  }
}

const songs = (...names) => names.map((name, i) => ({ id: `s${i}`, name }));

// The hand count for 2026 (lib/__tests__/yearRecap.test.js uses the same account):
//   Shows 7 · Bands 4 (Goose, Phish, Billy Strings, Mt. Joy) · Venues 5 ·
//   Songs heard 6 distinct · Top bands Goose 3, Phish 2, Billy Strings 1,
//   Mt. Joy 1 · Top songs Hot Tea 3, Arcadia 2, then the 1s A–Z ·
//   Busiest month June (3) · updated through Dec 31, 2026.
const SHOWS = [
  { id: 'old', artist: 'Goose', venue: 'Red Rocks Amphitheatre', city: 'Morrison', date: '2025-07-04', setlist: songs('Hot Tea') },
  { id: 'g1', artist: 'Goose', venue: 'Red Rocks Amphitheatre', city: 'Morrison', date: '2026-06-20', setlist: songs('Hot Tea', 'Arcadia', 'Hot Tea') },
  { id: 'g2', artist: 'goose (US)', venue: 'Red Rocks Amphitheatre', city: 'Morrison', date: '21-06-2026', setlist: songs('Arcadia', 'Hot Tea') },
  { id: 'p1', artist: 'Phish', venue: 'Madison Square Garden', city: 'New York', date: '2026-12-31', setlist: songs('Tweezer', 'Fuego') },
  { id: 'p2', artist: 'Phish', venue: 'madison square garden', city: 'New York', date: '2026-06-28', setlist: songs('Tweezer') },
  { id: 'b1', artist: 'Billy Strings', venue: 'The Capitol Theatre', city: 'Port Chester', date: '2026-03-14', setlist: songs('Hungry Child', 'Dust in a Baggie') },
  { id: 'g3', artist: 'Goose', venue: 'The Salt Shed', city: 'Chicago', date: '2026-01-01', setlist: songs('Hot Tea') },
  { id: 'm1', artist: 'Mt. Joy', venue: 'Ryman Auditorium', city: 'Nashville', date: '2026-08-09', setlist: [] },
  { id: 'next', artist: 'Phish', venue: 'Madison Square Garden', city: 'New York', date: '2027-01-01', setlist: songs('Tweezer') },
];

const RARITY = {
  rarest: { name: "Feel It Now", band: 'Goose', timesPlayed: 3, date: '2026-06-20', slug: 'goose' },
  bustOuts: [{ name: 'Slow Ready', band: 'Goose', gap: 140, date: '2026-06-21', venue: 'Red Rocks', slug: 'goose' }],
};
const NO_RARITY = { rarest: null, bustOuts: [] };

function bothPages(rarity) {
  const recap = computeYearRecap(SHOWS, 2026);
  const payload = recapSharePayload(recap, rarity);
  const owner = recapDisplay(payload);
  const page = card.renderRecapPage(card.cleanRecap(payload), 'TESTCODE');
  return { recap, payload, owner, html: page.body };
}

const has = (html, text) => assert.ok(html.includes(escapeHtml(text)), `share page is missing: ${text}`);

test('hand count: both pages show 7 shows, 4 bands, 5 venues, 6 songs heard', () => {
  const { owner, html } = bothPages(RARITY);
  assert.deepStrictEqual(owner.stats.map((s) => [s.value, s.label]), [['7', 'Shows'], ['4', 'Bands'], ['5', 'Venues'], ['6', 'Songs heard']]);
  for (const s of owner.stats) assert.match(html, new RegExp(`<div class="n">${s.value}</div><div class="l">${s.label}</div>`));
});

test('summary line is the same, updated through the latest show', () => {
  const { owner, html } = bothPages(RARITY);
  assert.strictEqual(owner.summary, '7 shows, 4 bands, 6 songs heard. Updated through Dec 31, 2026.');
  has(html, owner.summary);
});

test('top bands and top songs: same rows, same order, same counts', () => {
  const { owner, html } = bothPages(RARITY);
  assert.deepStrictEqual(owner.topBands.map((b) => `${b.name} ${b.count}`), ['Goose 3 shows', 'Phish 2 shows', 'Billy Strings 1 show', 'Mt. Joy 1 show']);
  assert.deepStrictEqual(owner.topSongs.map((s) => `${s.name} ${s.count}`).slice(0, 2), ['Hot Tea 3×', 'Arcadia 2×']);
  let at = 0;
  for (const b of owner.topBands) {
    const i = html.indexOf(`<td>${b.rank}. ${escapeHtml(b.name)}</td><td class="num">${b.count}</td>`, at);
    assert.ok(i > at, `band row in order: ${b.name}`);
    at = i;
  }
  for (const s of owner.topSongs) {
    const i = html.indexOf(`<td>${escapeHtml(s.name)}`, at);
    assert.ok(i > at, `song row in order: ${s.name}`);
    assert.ok(html.slice(i, i + 300).includes(`${s.count.replace('×', '&times;')}</td>`), `song count: ${s.name}`);
    at = i;
  }
});

test('rare ones and highlights: the same lines', () => {
  const { owner, html } = bothPages(RARITY);
  assert.strictEqual(owner.rare.length, 2);
  for (const r of owner.rare) {
    has(html, r.name);
    has(html, r.count);
  }
  assert.ok(owner.highlights.length >= 1);
  for (const h of owner.highlights) has(html, h.text);
  assert.ok(html.includes(DATA_SOURCE_NOTE), 'the share page writes the note as a literal');
  assert.strictEqual(owner.dataSourceNote, DATA_SOURCE_NOTE);
});

test('without rarity: no Rare ones on either page, never a zero state', () => {
  const { owner, html } = bothPages(NO_RARITY);
  assert.deepStrictEqual(owner.rare, []);
  assert.ok(!html.includes('<h2>Rare ones</h2>'));
});

test('a show with no setlist counts as a show and a band, not toward songs', () => {
  const { recap, owner } = bothPages(RARITY);
  assert.deepStrictEqual(recap.noSetlist.map((s) => s.id), ['m1']);
  assert.strictEqual(owner.stats[0].value, '7');
});

test('the payload carries nothing the share page must not show', () => {
  const { payload } = bothPages(RARITY);
  const json = JSON.stringify(payload);
  for (const k of ['"id"', 'uid', 'email', 'notes', 'noSetlist', 'city']) assert.ok(!json.includes(k), `no ${k}`);
});

console.log(`\nyear recap parity: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
