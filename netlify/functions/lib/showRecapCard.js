// netlify/functions/lib/showRecapCard.js
//
// One show's recap as an image (5.60.73), on the Year in Review card's
// drawing pieces: band, venue, date and the facts lib/songFacts.js knows.
//
//   POST /api/my-poster { action: 'image', kind: 'feed'|'story', showId }
//
// WHAT IT MAY CONTAIN. Only what's below: no rating, no note, no friend's
// name, no user name. A fact that isn't known isn't there. The setlist's
// source is credited whenever a number came from a setlist.

const heard = require('./heardRecord');
const { cardParts } = require('./yearRecapCard');
const { formatShowDate } = require('./publicPageHtml');
const { sourceLabel } = require('../../../lib/setlistSources');

const { textWidth, clip } = heard.svgText;
const { COLORS, SIZES, text, label, rule, frame, num } = cardParts;

/** [value, label] for each known fact, in reading order. */
function recapFacts(recap) {
  const many = (n, one, more) => (n === 1 ? one : more);
  return [
    [recap.songs, many(recap.songs, 'Song played', 'Songs played')],
    [recap.newForYou, 'New for me'],
    [recap.bustouts, many(recap.bustouts, 'Bust-out', 'Bust-outs')],
    [recap.jamcharts, many(recap.jamcharts, 'Jam-chart version', 'Jam-chart versions')],
    [recap.timesSeen, many(recap.timesSeen, 'Time seeing them', 'Times seeing them')],
  ].filter(([n]) => n > 0);
}

/** Up to two lines of `value`, breaking between words, the last one clipped. */
function twoLines(value, size, width) {
  const words = String(value || '').trim().split(/\s+/);
  let first = '';
  while (words.length) {
    const next = first ? `${first} ${words[0]}` : words[0];
    if (first && textWidth(next, size, 800) > width) break;
    first = next;
    words.shift();
  }
  return [clip(first, size, 800, width), ...(words.length ? [clip(words.join(' '), size, 800, width)] : [])];
}

/** The card as SVG. */
function showRecapSvg(show, recap, kind) {
  const story = kind === 'story';
  const { width, height } = SIZES[story ? 'story' : 'feed'];
  const pad = story ? 104 : 88;
  const inner = width - pad * 2;
  const mid = width / 2;
  const out = [];
  let y = story ? 250 : 150;

  out.push(label(mid, y, 'I was there', story ? 28 : 24, 'middle'));
  const size = story ? 104 : 88;
  y += size * 1.2;
  twoLines(show.artist, size, inner).forEach((line, i) => {
    if (i) y += size * 1.05;
    out.push(text(mid, y, line, { size, weight: 800, fill: COLORS.orange, anchor: 'middle' }));
  });
  y += size * 0.75;
  if (show.venue) {
    out.push(text(mid, y, clip(show.venue, 42, 700, inner), { size: 42, weight: 700, anchor: 'middle' }));
    y += 54;
  }
  out.push(text(mid, y, clip([show.city, formatShowDate(show.date, 'long')].filter(Boolean).join(' · '), 32, 400, inner), { size: 32, weight: 400, fill: COLORS.muted, anchor: 'middle' }));
  y += story ? 90 : 60;
  out.push(rule(pad, width - pad, y));

  const footY = height - (story ? 140 : 96);
  const facts = recapFacts(recap);
  const room = footY - (story ? 150 : 110) - y;
  const row = Math.min(story ? 170 : 132, room / Math.max(1, facts.length));
  const numSize = Math.min(story ? 92 : 76, row * 0.6);
  let ry = y + (room - row * facts.length) / 2 + row / 2 + numSize * 0.35;
  facts.forEach(([n, what], i) => {
    out.push(text(pad + inner * 0.32, ry, num(n), { size: numSize, weight: 800, fill: i === 1 ? COLORS.orange : COLORS.mint, anchor: 'end' }));
    out.push(text(pad + inner * 0.32 + 36, ry - numSize * 0.08, clip(what, numSize * 0.48, 700, inner * 0.68 - 36), { size: numSize * 0.48, weight: 700 }));
    ry += row;
  });

  const footRule = footY - (story ? 96 : 74);
  out.push(rule(pad, width - pad, footRule));
  out.push(text(mid, footY, 'mysetlists.net', { size: story ? 42 : 36, weight: 800, fill: COLORS.orange, anchor: 'middle' }));
  if (recap.songs) {
    out.push(text(mid, footY + (story ? 40 : 32), `Setlist: ${sourceLabel(show.setlistSource || 'setlistfm')}`, { size: story ? 22 : 19, weight: 400, fill: COLORS.muted, anchor: 'middle' }));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${frame(width, height, 40)}${out.join('')}</svg>`;
}

module.exports = { showRecapSvg, recapFacts };
