// lib/og.js — the OG Tournament: the original WhatsApp-era history
// (from 1 January 2026, the *_data.json files parse_chat.py made),
// kept as a private archive inside the app.
//
// Two Firestore docs, both readable only by the owner and the people the
// owner lets in (see firestore.rules, match /og/{docId}):
//   og/access   { ownerUid, viewers: [uid] }
//   og/archive  { json, players, start, end, updatedAt } — the whole
//               history as one compact JSON string (well under 1 MiB).
//
// The archive's players aren't app accounts — they're the names people
// posted under in the group — so it's shown through the tournament views
// with made-up member ids ('og0', 'og1', …) and the names alongside.
import { useEffect, useState } from 'react';
import { arrayRemove, arrayUnion, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from './firestore';
import { db } from './firebase';
import { useAuth } from './useAuth';

// The account that may claim the archive the first time; firestore.rules
// checks the same name. After that, og/access.ownerUid decides.
export const OG_OWNER_USERNAME = 'borg';
export const OG_GAMES = ['queens', 'tango', 'mini', 'zip', 'patches', 'wend', 'sumbreak'];

// ── Pure: building and reading the archive ─────────────────────────────

// 'queens_data.json' -> 'queens'
export function gameFromFilename(name) {
  const base = String(name || '').toLowerCase().split('/').pop();
  return OG_GAMES.find(g => base.startsWith(`${g}_data`) || base === `${g}.json`) || null;
}

// A sender WhatsApp only knew by number: left out, as the old site did.
const isPhoneNumber = name => /^\+?[\d\s()-]{7,}$/.test(name.trim());
const isIsoDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);

// rawByGame: { queens: { 'Igor': [{ date, time_seconds, ... }], ... }, ... }
// -> { version, players, start, end, games: { queens: [[playerIndex, date, seconds]] } }
export function compactArchive(rawByGame) {
  const names = new Set();
  for (const game of OG_GAMES) {
    for (const name of Object.keys(rawByGame[game] || {})) {
      if (!isPhoneNumber(name)) names.add(name.trim());
    }
  }
  const players = [...names].sort((a, b) => a.localeCompare(b));
  const index = new Map(players.map((n, i) => [n, i]));
  const games = {};
  let start = null;
  let end = null;
  for (const game of OG_GAMES) {
    const rows = [];
    const seen = new Set();
    for (const [rawName, entries] of Object.entries(rawByGame[game] || {})) {
      const i = index.get(rawName.trim());
      if (i === undefined || !Array.isArray(entries)) continue;
      for (const e of entries) {
        const secs = Number(e?.time_seconds);
        if (!isIsoDate(e?.date) || !(secs > 0)) continue;
        const key = `${i}|${e.date}`;
        if (seen.has(key)) continue; // one time per person per day
        seen.add(key);
        rows.push([i, e.date, secs]);
        if (!start || e.date < start) start = e.date;
        if (!end || e.date > end) end = e.date;
      }
    }
    rows.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] - b[0]));
    if (rows.length) games[game] = rows;
  }
  return { version: 1, players, start, end, games };
}

// Puts a fresh import over the archive already there: each game in
// `incoming` replaces that game; games it doesn't have stay as they were.
// So picking just queens_data.json updates Queens and leaves the rest.
export function mergeArchives(current, incoming) {
  if (!current) return incoming;
  const players = [...new Set([...current.players, ...incoming.players])].sort((a, b) => a.localeCompare(b));
  const index = new Map(players.map((n, i) => [n, i]));
  const games = {};
  let start = null;
  let end = null;
  for (const game of OG_GAMES) {
    const src = incoming.games[game]?.length ? incoming : current.games[game]?.length ? current : null;
    if (!src) continue;
    const rows = src.games[game].map(([i, date, secs]) => [index.get(src.players[i]), date, secs]);
    rows.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0] - b[0]));
    games[game] = rows;
    if (!start || rows[0][1] < start) start = rows[0][1];
    if (!end || rows[rows.length - 1][1] > end) end = rows[rows.length - 1][1];
  }
  return { version: 1, players, start, end, games };
}

export function archiveRowCount(archive) {
  return Object.values(archive.games).reduce((n, rows) => n + rows.length, 0);
}

export function parseArchive(json) {
  try {
    const a = JSON.parse(json);
    if (!a || !Array.isArray(a.players) || !a.games || !isIsoDate(a.start) || !isIsoDate(a.end)) return null;
    return a;
  } catch {
    return null;
  }
}

// The archive in the shape the tournament views take (TournamentEditorial).
export function archiveView(archive) {
  const games = OG_GAMES.filter(g => archive.games[g]?.length);
  const members = archive.players.map((_, i) => `og${i}`);
  const names = Object.fromEntries(archive.players.map((n, i) => [`og${i}`, n]));
  const byUidGame = Object.fromEntries(members.map(uid => [uid, Object.fromEntries(games.map(g => [g, []]))]));
  for (const g of games) {
    for (const [i, date, timeSeconds] of archive.games[g]) {
      byUidGame[`og${i}`]?.[g]?.push({ date, timeSeconds });
    }
  }
  // Someone with no times at all would only be an empty row everywhere.
  const active = members.filter(uid => games.some(g => byUidGame[uid][g].length));
  // Each game's last day: Queens can run on after the others stopped.
  const gameEnds = Object.fromEntries(games.map(g => [g, archive.games[g][archive.games[g].length - 1][1]]));
  return { members: active, names, byUidGame, games, gameEnds, start: archive.start, end: archive.end };
}

// Reads the picked files: the five *_data.json files from the old site.
export async function archiveFromFiles(files) {
  const raw = {};
  const unknown = [];
  for (const file of files) {
    const game = gameFromFilename(file.name);
    if (!game) { unknown.push(file.name); continue; }
    try {
      raw[game] = JSON.parse(await file.text());
    } catch {
      throw new Error(`${file.name} isn't valid JSON.`);
    }
  }
  if (unknown.length) throw new Error(`Not one of the old data files: ${unknown.join(', ')}. Pick queens_data.json, tango_data.json, mini_data.json, zip_data.json, patches_data.json, wend_data.json and sumbreak_data.json.`);
  const archive = compactArchive(raw);
  if (!archive.start) throw new Error('No times found in those files.');
  return archive;
}

// ── Firestore ────────────────────────────────────────────────────────────

// Whether the signed-in person can open the OG Tournament.
//   'loading' | 'owner' | 'viewer' | 'claimable' (the owner, first visit) | 'none'
export function useOgAccess() {
  const { user, profile } = useAuth();
  const uid = user?.uid;
  const mayClaim = (profile?.username || '').toLowerCase() === OG_OWNER_USERNAME;
  const [state, setState] = useState({ status: 'loading', access: null });
  // A denied listener stops for good, so after the owner's first claim it
  // has to be opened again to see the new doc (claimOg fires this event).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const again = () => setTick(t => t + 1);
    window.addEventListener(CLAIMED_EVENT, again);
    return () => window.removeEventListener(CLAIMED_EVENT, again);
  }, []);

  useEffect(() => {
    if (!uid) { setState({ status: 'none', access: null }); return; }
    setState({ status: 'loading', access: null });
    // Anyone not let in gets permission-denied here, which simply means "no tab".
    return onSnapshot(
      doc(db, 'og', 'access'),
      snap => {
        if (!snap.exists()) { setState({ status: mayClaim ? 'claimable' : 'none', access: null }); return; }
        const access = snap.data();
        const status = access.ownerUid === uid ? 'owner' : (access.viewers || []).includes(uid) ? 'viewer' : 'none';
        setState({ status, access });
      },
      () => setState({ status: mayClaim ? 'claimable' : 'none', access: null }),
    );
  }, [uid, mayClaim, tick]);

  return state;
}

const CLAIMED_EVENT = 'og-access-claimed';
let claiming = null;

export async function claimOg(uid) {
  // The tab (AppShell) and the page both ask; one write is enough.
  claiming = claiming || setDoc(doc(db, 'og', 'access'), { ownerUid: uid, viewers: [] });
  try {
    await claiming;
  } finally {
    claiming = null;
  }
  window.dispatchEvent(new Event(CLAIMED_EVENT));
}

export function useOgArchive(enabled) {
  const [state, setState] = useState({ loading: true, archive: null, error: null });
  useEffect(() => {
    if (!enabled) { setState({ loading: false, archive: null, error: null }); return; }
    return onSnapshot(
      doc(db, 'og', 'archive'),
      snap => setState({ loading: false, archive: snap.exists() ? parseArchive(snap.data().json) : null, error: null }),
      error => setState({ loading: false, archive: null, error }),
    );
  }, [enabled]);
  return state;
}

export async function saveArchive(archive) {
  await setDoc(doc(db, 'og', 'archive'), {
    json: JSON.stringify(archive),
    players: archive.players.length,
    start: archive.start,
    end: archive.end,
    updatedAt: serverTimestamp(),
  });
}

// Letting someone in, by their username in the app.
export async function addOgViewer(username, ownerUid) {
  const lowered = String(username || '').trim().replace(/^@/, '').toLowerCase();
  if (!lowered) throw new Error('Type a username.');
  const snap = await getDoc(doc(db, 'usernames', lowered));
  if (!snap.exists()) throw new Error(`Nobody is called "${username.trim()}" here.`);
  const uid = snap.data().uid;
  if (uid === ownerUid) throw new Error("That's you — you can always see it.");
  await updateDoc(doc(db, 'og', 'access'), { viewers: arrayUnion(uid) });
  return uid;
}

export async function removeOgViewer(uid) {
  await updateDoc(doc(db, 'og', 'access'), { viewers: arrayRemove(uid) });
}
