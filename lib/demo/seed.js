// lib/demo/seed.js — the sample friend group for the "Take the tour" preview.
// Built like the regression suite's (scripts/seed-emulator.mjs), but dated
// up to today, so Today, the feed and this month's standings always have
// something in them. Times come from a seeded PRNG.
//
// Robin (the visitor) has played Queens and Tango today and left the other
// games open, so there is something to log during the tour. There is also a
// tournament invite, a friend request, a chat and a little conversation in
// the feed.
import { Timestamp } from 'firebase/firestore';
import { GAME_IDS, activePuzzleDayIso, addDaysIso, isPlayableOn, puzzleNumberFor } from '../games';

function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function days(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDaysIso(d, 1)) out.push(d);
  return out;
}

const at = (iso, hour = 10, minute = 0) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute);
};

const BASE_SECONDS = { queens: 28, tango: 40, mini: 45, zip: 22, patches: 35, wend: 75, sumbreak: 50 };

/** Every document of the sample account and its friends, keyed by path. */
export function buildDemoData(me) {
  const now = new Date();
  const liveDay = activePuzzleDayIso(now);
  const [y, m] = liveDay.split('-').map(Number);
  // This month and all of last month: this month's standings and History's
  // month-by-month view both have something to show.
  const monthStart = `${y}-${String(m).padStart(2, '0')}-01`;
  const firstDay = addDaysIso(monthStart, -1).slice(0, 8) + '01';
  const created = Timestamp.fromDate(at(firstDay, 9));

  const PLAYERS = [
    { uid: me, username: 'Robin', skill: 0.9, turnout: 0.92 },
    { uid: 'u_ana', username: 'Ana', skill: 0.8, turnout: 0.9 },
    { uid: 'u_nick', username: 'Nick', skill: 1.1, turnout: 0.75 },
    { uid: 'u_jacco', username: 'JaccoW', skill: 0.95, turnout: 0.65 },
    { uid: 'u_mila', username: 'Mila', skill: 1.2, turnout: 0.5 },
  ];
  const OTHERS = [
    { uid: 'u_sam', username: 'Sam' },     // sent Robin a friend request
    { uid: 'u_lotte', username: 'Lotte' }, // findable by username, runs a public tournament
  ];

  const data = {};
  const put = (path, value) => { data[path] = value; };

  for (const p of [...PLAYERS, ...OTHERS]) {
    put(`users/${p.uid}`, { email: `${p.username.toLowerCase()}@example.com`, username: p.username, friends: [], createdAt: created });
    put(`usernames/${p.username.toLowerCase()}`, { uid: p.uid, createdAt: created });
  }
  // The visitor: the first-visit walkthrough and the notification pop-up stay
  // out of the way of the guided tour.
  put(`users/${me}`, {
    ...data[`users/${me}`], scoreEntryDefault: 'paste', showTour: false, notificationsSeenAt: Timestamp.fromDate(now),
  });

  const friendPairs = [
    ...PLAYERS.filter(p => p.uid !== me).map(p => [me, p.uid]),
    ['u_ana', 'u_nick'], ['u_nick', 'u_lotte'], ['u_ana', 'u_lotte'],
  ];
  for (const [a, b] of friendPairs) {
    put(`users/${a}/friends/${b}`, { since: created });
    put(`users/${b}/friends/${a}`, { since: created });
  }
  put(`users/${me}/friendRequests/u_sam`, { status: 'pending', sentAt: Timestamp.fromDate(new Date(now.getTime() - 3 * 3600000)) });

  // Times. Today's posts only once they'd have been uploaded (after 09:05).
  const rand = prng(20261013);
  const playedToday = new Set(['queens', 'tango']);
  for (const date of days(firstDay, liveDay)) {
    for (const game of GAME_IDS) {
      if (!isPlayableOn(game, date)) continue;
      for (const p of PLAYERS) {
        const roll = rand();
        const jitter = rand();
        let h = 0;
        for (const ch of `${p.uid}/${game}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const submitted = at(date, 9, 5 + (h % 170));
        if (date === liveDay) {
          if (p.uid === me ? !playedToday.has(game) : roll >= p.turnout) continue;
          if (submitted > now) continue;
        } else if (roll >= p.turnout) continue;
        const seconds = Math.max(8, Math.round(BASE_SECONDS[game] * p.skill * (0.6 + jitter * 0.9)));
        put(`scores/${p.uid}/${game}/${date}`, {
          timeSeconds: seconds,
          puzzleNum: puzzleNumberFor(game, date),
          submittedAt: Timestamp.fromDate(submitted),
        });
      }
    }
  }

  // Tournaments: this month, so the standings are about now.
  const everyone = PLAYERS.map(p => p.uid);
  const tournaments = [
    { id: 't_coffee', name: 'Coffee Break Cup', ownerId: me, members: everyone,
      games: ['queens', 'tango', 'mini', 'zip', 'patches'], scoringMetric: 'simple',
      eligibilityThresholdPct: 20, joinPolicy: 'anytime', revealPolicy: 'live', revealIntervalDays: 5 },
    { id: 't_ratio', name: 'Ratio League', ownerId: 'u_nick', members: [me, 'u_ana', 'u_nick', 'u_jacco'],
      games: ['queens', 'zip'], scoringMetric: 'ratio',
      eligibilityThresholdPct: 30, joinPolicy: 'monthly', revealPolicy: 'interval', revealIntervalDays: 5 },
    { id: 't_wend', name: 'Wend Weekly', ownerId: 'u_ana', members: ['u_ana', 'u_mila'],
      games: ['wend'], scoringMetric: 'simple',
      eligibilityThresholdPct: 20, joinPolicy: 'anytime', revealPolicy: 'live', revealIntervalDays: 5 },
    { id: 't_zip', name: 'Zip Masters', ownerId: 'u_lotte', members: ['u_lotte', 'u_nick'],
      games: ['zip'], scoringMetric: 'simple',
      eligibilityThresholdPct: 20, joinPolicy: 'anytime', revealPolicy: 'live', revealIntervalDays: 5 },
  ];
  for (const { id, ...t } of tournaments) {
    put(`tournaments/${id}`, {
      ...t, nameLower: t.name.toLowerCase(), startDate: firstDay, status: 'active', createdAt: created,
    });
    for (const uid of t.members) {
      put(`tournaments/${id}/members/${uid}`, { joinedAt: created, role: uid === t.ownerId ? 'owner' : 'member' });
    }
  }
  put(`users/${me}/tournamentInvites/t_wend`, {
    tournamentName: 'Wend Weekly', invitedBy: 'u_ana', sentAt: Timestamp.fromDate(addHours(now, -20)), status: 'pending',
  });
  put(`users/${me}/tournamentPrefs/t_coffee`, { pinned: true });

  // A little conversation on today's (or, before the first upload, yesterday's) Queens.
  const socialDay = data[`scores/u_ana/queens/${liveDay}`] ? liveDay : addDaysIso(liveDay, -1);
  for (const uid of ['u_ana', me, 'u_jacco']) {
    const path = `scores/${uid}/queens/${socialDay}`;
    if (!data[path]) {
      put(path, { timeSeconds: uid === 'u_ana' ? 19 : 31, puzzleNum: puzzleNumberFor('queens', socialDay), submittedAt: Timestamp.fromDate(at(socialDay, 9, 20)) });
    }
  }
  const reactAt = Timestamp.fromDate(addHours(now, -0.5));
  const social = [
    { post: `scores/u_ana/queens/${socialDay}`, reactions: { [me]: '🔥', u_nick: '😮' }, comments: [['f1', 'u_nick', 'how is that even possible']] },
    { post: `scores/${me}/queens/${socialDay}`, reactions: { u_ana: '👏' }, comments: [['f2', 'u_ana', 'not bad!'], ['f3', 'u_jacco', 'tomorrow is mine']] },
    { post: `scores/u_jacco/queens/${socialDay}`, reactions: { u_ana: '😂' }, comments: [] },
  ];
  for (const { post, reactions, comments } of social) {
    for (const [uid, emoji] of Object.entries(reactions)) put(`${post}/reactions/${uid}`, { emoji, at: reactAt });
    comments.forEach(([id, authorUid, text], i) => {
      put(`${post}/comments/${id}`, { authorUid, text, createdAt: Timestamp.fromMillis(reactAt.toMillis() - (10 - i) * 60000) });
    });
  }

  // A short chat in the Coffee Break Cup.
  const chat = [
    ['c1', 'u_nick', 'who else got stuck on Queens yesterday', -15 * 60],
    ['c2', 'u_ana', 'not me 😌', -14 * 60 - 50],
    ['c3', 'u_ana', 'Zip was brutal though', -14 * 60 - 49],
    ['c4', me, 'rematch tomorrow, same time', -14 * 60 - 30],
    ['c5', 'u_jacco', 'morning all, Tango in 0:41, beat that', -90],
    ['c6', 'u_mila', 'challenge accepted', -75],
  ];
  for (const [id, authorUid, text, minutes] of chat) {
    put(`tournaments/t_coffee/messages/${id}`, { authorUid, text, createdAt: Timestamp.fromMillis(now.getTime() + minutes * 60000) });
  }

  return data;
}

function addHours(date, hours) {
  return new Date(date.getTime() + hours * 3600000);
}
