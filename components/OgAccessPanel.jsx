// components/OgAccessPanel.jsx — the OG Tournament's owner-only section:
// who else can see it, and loading the old data in (again).
import { useEffect, useState } from 'react';
import { resolveUser } from '../lib/users';
import { getGame } from '../lib/games';
import { addOgViewer, archiveFromFiles, archiveRowCount, mergeArchives, OG_GAMES, removeOgViewer, saveArchive } from '../lib/og';

const listGames = ids => {
  const labels = ids.map(id => getGame(id)?.label || id);
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}` : labels[0];
};

// `current` is the archive already saved (null before the first import).
// Files picked again replace those games; the others are kept.
export function OgImport({ current = null }) {
  const hasArchive = Boolean(current);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  async function onPick(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    setMessage(null);
    try {
      const incoming = await archiveFromFiles(files);
      const picked = OG_GAMES.filter(g => incoming.games[g]);
      const kept = hasArchive ? OG_GAMES.filter(g => !incoming.games[g] && current.games[g]) : [];
      const archive = mergeArchives(current, incoming);
      if (hasArchive) {
        const question = kept.length
          ? `Update ${listGames(picked)} with these files (${incoming.start} to ${incoming.end})? ${listGames(kept)} stay as they are.`
          : `Replace the OG Tournament with these files (${archive.players.length} players, ${archive.start} to ${archive.end})?`;
        if (!window.confirm(question)) return;
      }
      await saveArchive(archive);
      const what = kept.length ? `Updated ${listGames(picked)}: ` : 'Loaded ';
      setMessage({ ok: true, text: `${what}${archiveRowCount(archive).toLocaleString('en-GB')} times from ${archive.players.length} players, ${archive.start} to ${archive.end}.` });
    } catch (err) {
      setMessage({ ok: false, text: err.message || 'Could not load those files.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="og-import">
      <p className="og-help">
        Pick the old site's data files: <code>queens_data.json</code>, <code>tango_data.json</code>,{' '}
        <code>mini_data.json</code>, <code>zip_data.json</code> and <code>patches_data.json</code>, from the
        project's <code>Final Version</code> folder. You can select all five at once.
        {hasArchive && ' Pick only some of them to update just those games.'}
      </p>
      <label className={`btn-sm og-file${busy ? ' is-busy' : ''}`}>
        {busy ? 'Loading…' : hasArchive ? 'Load new files…' : 'Choose the files…'}
        <input type="file" accept=".json,application/json" multiple onChange={onPick} disabled={busy} data-testid="og-import" />
      </label>
      {message && <p className={`og-message${message.ok ? '' : ' og-message-error'}`} role="status">{message.text}</p>}
    </div>
  );
}

export default function OgAccessPanel({ access, myUid, archive }) {
  const viewers = access?.viewers || [];
  const [names, setNames] = useState({});
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.all(viewers.map(uid => resolveUser(uid))).then(list => {
      if (live) setNames(Object.fromEntries(list.map(u => [u.uid, u.username])));
    });
    return () => { live = false; };
  }, [viewers.join(',')]);

  async function add(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await addOgViewer(username, myUid);
      setUsername('');
    } catch (err) {
      setError(err.message || 'Could not add them.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(uid) {
    if (!window.confirm(`Stop ${names[uid] || 'them'} from seeing the OG Tournament?`)) return;
    try { await removeOgViewer(uid); }
    catch (err) { window.alert(err.message || 'Could not remove them.'); }
  }

  return (
    <div className="leaderboard-card og-access">
      <div className="lb-title">Who can see this</div>
      <p className="og-help">Only you, and the people below. Nobody else sees the tab.</p>

      <form className="og-add" onSubmit={add}>
        <input
          className="search-input og-input"
          value={username}
          onChange={e => setUsername(e.target.value)}
          placeholder="Their username"
          aria-label="Username to let in"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
        />
        <button type="submit" className="btn-sm" disabled={busy || !username.trim()}>Let in</button>
      </form>
      {error && <p className="og-message og-message-error" role="alert">{error}</p>}

      {viewers.length === 0 ? (
        <p className="og-empty">Nobody else yet.</p>
      ) : (
        <ul className="og-viewers">
          {viewers.map(uid => (
            <li key={uid} data-snap="og:viewer">
              <span>{names[uid] || '…'}</span>
              <button type="button" className="btn-sm btn-sm-ghost" onClick={() => remove(uid)} aria-label={`Remove ${names[uid] || 'this person'}`}>Remove</button>
            </li>
          ))}
        </ul>
      )}

      <div className="lb-title og-subtitle">The data</div>
      <OgImport current={archive} />
    </div>
  );
}
