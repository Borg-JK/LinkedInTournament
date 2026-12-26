// lib/colors.js
// The original dashboard hardcoded a color per (known) player name
// (PLAYER_COLORS). New accounts can't be enumerated in advance here, so
// this generates a stable, distinct color per uid instead — same visual
// role (a colored dot next to each name, consistent everywhere), just not
// hand-picked.
//
// The OG Tournament's players have synthetic ids og0, og1, … (their index in
// the archive's alphabetical player list). Hashing those gives near-identical
// hues — og0–og9 all land within 10° — so they take a fixed list instead:
// 20 colours picked by greedy farthest-point search in OKLab (lightness
// 0.45–0.78, chroma ≥ 0.115). Any two of the first 18 are at least ΔE 14
// apart. With that many players some pairs still look alike to colourblind
// readers, which is acceptable here because a name always sits beside the colour.
const OG_COLORS = [
  '#257de0', '#5ad40d', '#fe3a0c', '#176705', '#930278', '#f072fc', '#29cadc',
  '#a08813', '#914006', '#5a1ecc', '#b36593', '#f59694', '#9c52f7', '#9b9df4',
  '#025990', '#0c9f88', '#e2aa12', '#c5104b', '#fb3c97', '#28a507',
];

export function colorForUid(uid) {
  const og = /^og(\d+)$/.exec(uid);
  if (og) return OG_COLORS[Number(og[1]) % OG_COLORS.length];
  let hash = 0;
  for (let i = 0; i < uid.length; i++) hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  const hue = hash % 360;
  return `hsl(${hue} 70% 62%)`;
}

// A translucent version of a player colour, for fills and borders that tint
// rather than paint. The colour itself is never changed — only an alpha is
// added. Exists because appending a hex alpha (`${color}33`) silently stopped
// working when colours moved from hex to colorForUid()'s hsl(): the result
// isn't a valid colour, so borders fell back to the text colour and chart
// fills to solid black.
export function withAlpha(color, alpha) {
  if (color.startsWith('hsl(')) return color.replace(/\)$/, ` / ${alpha})`);
  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return color + Math.round(alpha * 255).toString(16).padStart(2, '0');
  }
  return color;
}
