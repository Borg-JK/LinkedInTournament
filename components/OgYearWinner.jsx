// components/OgYearWinner.jsx — the OG Tournament's winner of the year.
// The same rule as the monthly Overall table (lib/standings.js), over the
// whole archive instead of one month: each game is scored on its own for
// the year, and a player's year score is the sum of their game scores.
// One difference: with a ratio score (lower wins) a game someone didn't
// qualify in counts as last place in that game. Summed as-is, skipping a
// game would lower the total, and a player in 4 of 7 games would win.
import { useMemo } from 'react';
import { computeTournamentStandings } from '../lib/standings';
import { rankStandings } from '../lib/scoring';
import { getGame } from '../lib/games';
import { colorForUid } from '../lib/colors';

const fmtDay = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const andList = xs => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} & ${xs.at(-1)}` : xs[0] || '');

function rankClass(rank) {
  return rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : 'rank-other';
}

export default function OgYearWinner({ tournament, byUidGame, names, end }) {
  const year = tournament.startDate.slice(0, 4);
  const ratioLike = tournament.scoringMetric !== 'simple';
  const fmt = v => (ratioLike ? v.toFixed(3) : String(Math.round(v)));
  const unit = ratioLike ? 'total ratio' : 'points';

  const ranked = useMemo(() => {
    const base = computeTournamentStandings(tournament, byUidGame, end, {}).ranked;
    if (tournament.scoringMetric === 'simple') return base;
    const worst = {};
    for (const gId of tournament.games) {
      const values = base.map(r => r.perGame?.[gId]?.value).filter(v => v != null);
      if (values.length) worst[gId] = Math.max(...values);
    }
    const totals = {};
    for (const r of base) {
      totals[r.uid] = Object.entries(worst).reduce((sum, [gId, w]) => sum + (r.perGame?.[gId]?.value ?? w), 0);
    }
    const byUid = Object.fromEntries(base.map(r => [r.uid, r]));
    return rankStandings({ participants: Object.keys(totals), totals, sortDir: 'asc' })
      .map(({ uid, value, rank }) => ({ uid, value, rank, perGame: byUid[uid].perGame }));
  }, [tournament, byUidGame, end]);

  if (ranked.length === 0) {
    return <div className="leaderboard-card"><div className="lb-meta">Nobody qualified this year.</div></div>;
  }

  const champs = ranked.filter(r => r.rank === 1);
  const name = uid => names[uid] || '…';
  const yearOver = end >= `${year}-12-31`;
  const games = tournament.games.map(gId => {
    const winners = ranked.filter(r => r.perGame?.[gId]?.rank === 1);
    return { gId, label: getGame(gId)?.label || gId, winners, value: winners[0]?.perGame[gId].value };
  });

  return (
    <>
      <div className="leaderboard-card og-year-champ" style={{ '--champ': colorForUid(champs[0].uid) }}>
        <div className="og-year-eyebrow">{year} {champs.length > 1 ? 'champions' : 'champion'}</div>
        <div className="og-year-name">{andList(champs.map(c => name(c.uid)))}</div>
        <div className="lb-meta">
          {ratioLike ? fmt(champs[0].value) : Math.round(champs[0].value).toLocaleString('en-GB')} {unit} across {tournament.games.length} games.
          {' '}{yearOver ? 'The year is done.' : `Counted up to ${fmtDay(end)}, so this can still change.`}
        </div>
      </div>

      <div className="leaderboard-card">
        <div className="lb-header">
          <div className="lb-title">The year</div>
          <div className="lb-meta">
            Every game&apos;s year standings added up · qualifying players only
            {ratioLike && ' · a game someone didn’t qualify in (—) counts as last place in it'}
          </div>
        </div>
        <div className="lb-table-scroll">
          <table className="lb-table og-year-table">
            <thead>
              <tr>
                <th></th>
                <th className="player-name-cell">Player</th>
                {tournament.games.map(gId => <th key={gId}>{getGame(gId)?.label.slice(0, 1) || gId}</th>)}
                <th>{ratioLike ? 'Ratio' : 'Pts'}</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map(r => (
                <tr key={r.uid}>
                  <td><span className={`rank-badge ${rankClass(r.rank)}`}>{r.rank}</span></td>
                  <td className="player-name-cell">
                    <span className="player-chip">
                      <span className="player-dot" style={{ background: colorForUid(r.uid) }} />
                      {name(r.uid)}
                    </span>
                  </td>
                  {tournament.games.map(gId => (
                    <td key={gId}>{r.perGame?.[gId] ? fmt(r.perGame[gId].value) : '—'}</td>
                  ))}
                  <td><strong>{fmt(r.value)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="leaderboard-card">
        <div className="lb-header">
          <div className="lb-title">Game by game</div>
          <div className="lb-meta">Who won each game over the year</div>
        </div>
        <ul className="og-year-games">
          {games.map(g => (
            <li key={g.gId}>
              <span className="og-year-game">{g.label}</span>
              {g.winners.length ? (
                <span className="player-chip">
                  <span className="player-dot" style={{ background: colorForUid(g.winners[0].uid) }} />
                  {andList(g.winners.map(w => name(w.uid)))}
                  <span className="og-year-game-value">{fmt(g.value)} {ratioLike ? 'ratio' : 'pts'}</span>
                </span>
              ) : <span className="lb-meta">Nobody qualified</span>}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
