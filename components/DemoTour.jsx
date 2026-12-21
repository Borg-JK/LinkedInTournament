// components/DemoTour.jsx
// The guided tour of the "Take the tour" preview (lib/demo/mode.js): a
// visitor without an account is signed in as Robin, a sample player, and
// this walks them through every page — Today, a tournament, the feed,
// friends, finding tournaments, history — ending on "Create your account".
//
// It looks like the first-visit walkthrough (components/Walkthrough.jsx, the
// .tour styles), but spans pages: each step names the page it belongs on,
// and the step reached is kept in sessionStorage because the app's own links
// are full page loads. Hands-on steps let clicks through to the highlighted
// part (log a time, post in the chat, react in the feed) and nowhere else.
// Mounted once, in pages/_app.jsx, together with the preview's banner.
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/router';
import { DEMO_TOUR_EVENT, DEMO_TOUR_KEY, leaveDemo, restartDemoTour } from '../lib/demo/mode';

const STEPS = [
  { href: '/', title: 'Welcome, Robin',
    body: 'This is a sample account: Robin and four friends who play LinkedIn’s daily puzzles and compare times. Everything works, so try anything — nothing here is saved, and none of it is real. The tour takes about two minutes.' },
  { href: '/', target: 'scores', handsOn: true, title: 'Log your times here',
    body: 'Play a game on LinkedIn, tap Share → Copy, and paste it into that game’s box: the time and puzzle number are read for you. Robin has done Queens and Tango today. Try it: open Zip, choose “Type it in” and enter a time.' },
  { href: '/', target: 'days', title: 'Today, or yesterday',
    body: 'New puzzles go up at 9:00. Missed one? Switch to Yesterday and fill it in — it still counts.' },
  { href: '/', target: 'compare', title: 'Today vs. friends',
    body: 'Where your time ranks among your friends, game by game, as soon as they’ve played.' },
  { href: '/', target: 'tournaments', title: 'Tournaments',
    body: 'Compete over a month on the games you pick. Start one with “+ New” and invite friends, or find one to join. Invites show up at the top of Today — Ana has invited Robin to Wend Weekly.' },
  { href: '/tournaments/t_coffee?section=standings', target: 't-tabs', title: 'Standings',
    body: 'Each tournament has its own page. Standings rank everyone who played often enough this month, overall or per game, with charts of how it went day by day.' },
  { href: '/tournaments/t_coffee?section=battle', target: 't-body', title: 'Battle',
    body: 'Head to head: pick two players and see who wins on the days both of them played.' },
  { href: '/tournaments/t_coffee?section=hall', target: 't-body', title: 'Hall of Fame',
    body: 'Records worth bragging about: fastest times, longest streaks, most wins.' },
  { href: '/tournaments/t_coffee?section=chat', target: 'chat', handsOn: true, title: 'Chat',
    body: 'Every tournament has a chat for the trash talk. Say something — only this preview will see it.' },
  { href: '/feed', target: 'feed', handsOn: true, title: 'The feed',
    body: 'Your friends’ times from today and yesterday, newest first. React with an emoji or reply; whoever posted it gets a notification on Today.' },
  { href: '/friends', target: 'friends', handsOn: true, title: 'Friends',
    body: 'Find people by username and send a request. Sam wants to be Robin’s friend: accept it, and Sam’s times join the feed.' },
  { href: '/tournaments/search', target: 'find', handsOn: true, title: 'Find a tournament',
    body: 'Search by name and ask to join. Try it: type “zip” to find Lotte’s Zip Masters.' },
  { href: '/?view=history', target: 'history', title: 'Your history',
    body: 'Your own record, month by month and game by game: how your times are trending, and days you still have to fill in.' },
  { href: '/', target: 'settings', title: 'Make it yours',
    body: 'Choose how you enter scores — paste into each box, one paste box for everything, or type — and put your games in your own order.' },
  { href: '/', finale: true, title: 'That’s LinkedIn Tournament',
    body: 'Make an account to start logging your own times: just your email, no password. Or keep looking around Robin’s account first — the Preview button brings this tour back.' },
];

// Which page a step belongs on: the path plus the query that picks a view.
const KEYS = ['view', 'section'];
function placeKey(pathname, params) {
  return [pathname, ...KEYS.map(k => `${k}=${params[k] || ''}`)].join('|');
}
function hrefKey(href) {
  const url = new URL(href, 'http://x');
  return placeKey(url.pathname, Object.fromEntries(url.searchParams));
}

const visibleTarget = id => [...document.querySelectorAll(`[data-tour="${id}"]`)].find(el => el.getClientRects().length > 0) || null;

function readStep() {
  try {
    const raw = window.sessionStorage.getItem(DEMO_TOUR_KEY);
    if (raw === 'done' || raw === null) return null;
    const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < STEPS.length ? n : 0;
  } catch { return null; }
}
function writeStep(value) {
  try { window.sessionStorage.setItem(DEMO_TOUR_KEY, String(value)); } catch {}
}

export default function DemoTour() {
  const router = useRouter();
  const [i, setI] = useState(null); // null: tour closed
  const [el, setEl] = useState(null);
  const [rect, setRect] = useState(null);
  const [searched, setSearched] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    setI(readStep());
    const restart = () => setI(readStep());
    window.addEventListener(DEMO_TOUR_EVENT, restart);
    return () => window.removeEventListener(DEMO_TOUR_EVENT, restart);
  }, []);

  const step = i === null ? null : STEPS[i];
  const here = router.isReady ? placeKey(router.pathname === '/tournaments/[id]' ? router.asPath.split('?')[0] : router.pathname, router.query) : null;
  const onPage = !!step && here === hrefKey(step.href);

  // Take the visitor to the step's page if they're not on it.
  const pushed = useRef(null);
  useEffect(() => {
    if (!step || !router.isReady || onPage) { pushed.current = null; return; }
    if (pushed.current === step.href) return;
    pushed.current = step.href;
    router.push(step.href);
  }, [step, onPage, router]);

  // Find the step's part of the page: it may still be loading, so keep
  // looking for a few seconds before settling for a note in the middle.
  useEffect(() => {
    setEl(null); setRect(null); setSearched(false);
    if (!step || !onPage || !step.target) { setSearched(true); return undefined; }
    let tries = 0;
    const id = setInterval(() => {
      const found = visibleTarget(step.target);
      if (found || ++tries > 25) {
        clearInterval(id);
        setEl(found);
        setSearched(true);
        if (found) found.scrollIntoView({ block: 'center', inline: 'nearest' });
      }
    }, 150);
    return () => clearInterval(id);
  }, [step, onPage]);

  // Follow it: pages keep filling in as data arrives, and hands-on steps change them.
  useLayoutEffect(() => {
    if (!el) return undefined;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect(prev => (prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height ? prev : r));
    };
    measure();
    const id = setInterval(measure, 250);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [el]);

  // On a hands-on step the app may open its own dialog; step aside until it closes.
  useEffect(() => {
    if (!step?.handsOn) { setDialogOpen(false); return undefined; }
    const check = () => setDialogOpen(Boolean(document.querySelector('[aria-modal="true"]:not(.tour)')));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [step]);

  useEffect(() => {
    if (searched && !step?.handsOn) cardRef.current?.focus({ preventScroll: true });
  }, [searched, step]);

  const go = useCallback(n => {
    writeStep(n);
    setI(n);
  }, []);
  const finish = useCallback(() => {
    writeStep('done');
    setI(null);
  }, []);

  useEffect(() => {
    if (step === null) return undefined;
    const onKey = e => {
      if (e.target.closest?.('input, textarea, [contenteditable]')) return;
      if (e.key === 'Escape') finish();
      else if (e.key === 'ArrowRight' && i < STEPS.length - 1) go(i + 1);
      else if (e.key === 'ArrowLeft' && i > 0) go(i - 1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [step, i, go, finish]);

  if (!step || !onPage || !searched || dialogOpen) return null;

  const PAD = 8;
  const hole = rect && { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 };
  // Same placement as the walkthrough: below the part, else above it, else
  // pinned to the bottom of the screen; in the middle with nothing to show.
  let cardStyle = {};
  let pinned = false;
  if (hole) {
    const vh = window.innerHeight;
    const NOTE = 250;
    const below = hole.top + hole.height + 12;
    if (below + NOTE < vh) cardStyle = { top: below };
    else if (hole.top - 12 - NOTE > 0) cardStyle = { top: hole.top - 12, transform: 'translateY(-100%)' };
    else pinned = true;
  }
  const handsOn = step.handsOn && hole;

  return (
    <div className={`tour${handsOn ? ' tour-hands-on' : ''}`} role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {hole ? <div className="tour-hole" style={hole} aria-hidden="true" /> : <div className="tour-dim" aria-hidden="true" />}
      {handsOn && (
        <>
          <div className="tour-shield" style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }} />
          <div className="tour-shield" style={{ top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }} />
          <div className="tour-shield" style={{ top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height }} />
          <div className="tour-shield" style={{ top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height }} />
        </>
      )}
      <div
        className={`tour-card${hole ? '' : ' tour-card-center'}${pinned ? ' tour-card-pinned' : ''}`}
        style={cardStyle}
        ref={cardRef}
        tabIndex={-1}
        key={i}
      >
        <span className="tour-count">{step.finale ? 'Preview' : `${i + 1} of ${STEPS.length - 1}`}</span>
        <h2 id="tour-title" className="tour-title">{step.title}</h2>
        <p className="tour-body">{step.body}</p>
        <div className="tour-actions">
          {step.finale ? (
            <>
              <button type="button" className="tour-skip" onClick={() => go(i - 1)}>Back</button>
              <span className="tour-spacer" />
              <button type="button" className="btn-sm btn-sm-ghost" onClick={finish}>Keep exploring</button>
              <button type="button" className="btn-sm" onClick={() => leaveDemo('/signin')}>Create your account</button>
            </>
          ) : (
            <>
              <button type="button" className="tour-skip" onClick={finish}>Explore on my own</button>
              <span className="tour-spacer" />
              {i > 0 && <button type="button" className="btn-sm btn-sm-ghost" onClick={() => go(i - 1)}>Back</button>}
              <button type="button" className="btn-sm" onClick={() => go(i + 1)}>{i === 0 ? 'Show me' : 'Next'}</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// The preview's corner badge: it's sample data, the tour can start over,
// and the way out to a real account.
export function DemoBadge() {
  const [open, setOpen] = useState(false);
  return (
    <div className="demo-badge" role="region" aria-label="Preview">
      {open && (
        <div className="demo-badge-panel">
          <p>You’re looking at sample data. Nothing you change is saved.</p>
          <button type="button" className="btn-sm btn-sm-ghost" onClick={() => { setOpen(false); restartDemoTour(); }}>Restart tour</button>
          <button type="button" className="btn-sm" onClick={() => leaveDemo('/signin')}>Create your account</button>
        </div>
      )}
      <button type="button" className="demo-badge-btn" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        Preview
      </button>
    </div>
  );
}
