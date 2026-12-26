// pages/og.jsx — the OG Tournament: where it started, on WhatsApp, from
// January to September 2026. Private: only its owner and the people they
// let in can open it (lib/og.js, firestore.rules). Shown with the same
// Standings / Hall of Fame / Battle / Scoring views as a live tournament.
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/useAuth';
import { archiveView, claimOg, useOgAccess, useOgArchive } from '../lib/og';
import { SCORING_METRICS } from '../lib/scoring';
import AppShell from '../components/AppShell';
import TournamentEditorial from '../components/TournamentEditorial';
import OgAccessPanel, { OgImport } from '../components/OgAccessPanel';
import OgYearWinner from '../components/OgYearWinner';
import Skeleton from '../components/Skeleton';
import { getGame } from '../lib/games';

const fmtDay = iso => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function Panel({ title, children }) {
  return (
    <AppShell>
      <main className="app-main app-main-narrow">
        <div className="hero"><h1>The OG Tournament</h1></div>
        <section className="panel">
          {title && <h2>{title}</h2>}
          {children}
        </section>
      </main>
    </AppShell>
  );
}

export default function OgTournament() {
  const { user, profile, profileChecked, loading: authLoading } = useAuth();
  const router = useRouter();
  const { status, access } = useOgAccess();
  const allowed = status === 'owner' || status === 'viewer';
  const { loading, archive, error } = useOgArchive(allowed);
  const [metric, setMetric] = useState('simple');
  const [claimError, setClaimError] = useState(null);

  useEffect(() => {
    if (authLoading || !profileChecked) return;
    if (!user) { router.replace('/signin'); return; }
    if (!profile) { router.replace('/onboarding'); return; }
  }, [authLoading, profileChecked, user, profile, router]);

  // The owner's first visit sets up who can see it: just them, to start.
  useEffect(() => {
    if (status === 'claimable' && user?.uid) claimOg(user.uid).catch(err => setClaimError(err));
  }, [status, user?.uid]);

  const view = useMemo(() => (archive ? archiveView(archive) : null), [archive]);
  const tournament = useMemo(() => view && ({
    id: 'og',
    name: 'The OG Tournament',
    members: view.members,
    games: view.games,
    startDate: view.start,
    scoringMetric: metric,
    eligibilityThresholdPct: 50,
  }), [view, metric]);
  const archiveProps = useMemo(() => view && ({ byUidGame: view.byUidGame, names: view.names, periodEnd: view.end }), [view]);

  if (!profile || status === 'loading') return null;

  if (status === 'none' || claimError) {
    return (
      <Panel title="This one's private">
        <div className="section-sub">The OG Tournament is only open to the people its owner has let in.</div>
      </Panel>
    );
  }
  if (status === 'claimable' || loading) {
    return <AppShell><main className="app-main"><div className="leaderboard-card"><Skeleton variant="rows" count={5} /></div></main></AppShell>;
  }
  if (error) {
    return <Panel title="Couldn't load it"><div className="section-sub">{error.message}</div></Panel>;
  }
  if (!archive) {
    return status === 'owner' ? (
      <Panel title="Bring in the old data">
        <OgImport current={null} />
      </Panel>
    ) : (
      <Panel title="Nothing here yet">
        <div className="section-sub">The old data hasn't been loaded in yet.</div>
      </Panel>
    );
  }

  // Games whose times stop before the archive's last day (Queens kept going
  // in the group after the others stopped), named by where they stop.
  const stoppedEarly = {};
  for (const g of view.games) {
    if (view.gameEnds[g] < view.end) (stoppedEarly[view.gameEnds[g]] ||= []).push(getGame(g)?.label || g);
  }
  const stops = Object.entries(stoppedEarly).sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([day, labels]) => `${labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0]} ${labels.length > 1 ? 'stop' : 'stops'} on ${fmtDay(day).replace(/ \d{4}$/, '')}.`);
  const subtitle = `Where it started: every time posted in the WhatsApp group from ${fmtDay(view.start)} to ${fmtDay(view.end)}. `
    + (stops.length ? `${stops.join(' ')} ` : '')
    + `Standings count players who showed up at least ${tournament.eligibilityThresholdPct}% of the time.`;

  return (
    <AppShell>
      <TournamentEditorial
        tournament={tournament}
        myUid={null}
        archive={archiveProps}
        eyebrow="Archive · 2026"
        subtitle={subtitle}
        headerAside={(
          <label className="og-metric">
            <span>Scoring</span>
            <select className="editorial-select" value={metric} onChange={e => setMetric(e.target.value)}>
              {SCORING_METRICS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
        )}
        extraSections={[
          {
            id: 'year',
            label: 'Year winner',
            render: () => <OgYearWinner tournament={tournament} byUidGame={view.byUidGame} names={view.names} end={view.end} />,
          },
          ...(status === 'owner' ? [{
            id: 'access',
            label: 'Who can see this',
            render: () => <OgAccessPanel access={access} myUid={user.uid} archive={archive} />,
          }] : []),
        ]}
      />
    </AppShell>
  );
}
