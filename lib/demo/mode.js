// lib/demo/mode.js — the "Take the tour" preview.
// A visitor without an account clicks Take the tour on the sign-in page and
// is signed in as Robin, a sample player with a friend group, tournaments
// and a month of times (lib/demo/seed.js). It lives only in this browser
// tab: lib/firestore.js sends every read and write to
// lib/demo/demoFirestore.js instead of Firebase. components/DemoTour.jsx
// walks through each page. "Create your account", or signing out, clears it.
import { configureDemoStore, resetDemoStore } from './demoFirestore';
import { buildDemoData } from './seed';

const FLAG = 'lt-demo';
export const DEMO_TOUR_KEY = 'lt-demo-tour-step';
export const DEMO_TOUR_EVENT = 'lt-demo-tour-restart';
export const DEMO_UID = 'u_demo';
export const DEMO_USER = { uid: DEMO_UID, email: 'robin@example.com', isDemo: true };

configureDemoStore({ storageKey: 'lt-demo-data', seed: () => buildDemoData(DEMO_UID) });

let cached = null;
export function isDemo() {
  if (typeof window === 'undefined') return false;
  if (cached === null) {
    try { cached = window.sessionStorage.getItem(FLAG) === '1'; } catch { cached = false; }
  }
  return cached;
}

// A full page load, so the auth provider starts over with the sample account.
export function startDemo(path = '/') {
  try {
    window.sessionStorage.setItem(FLAG, '1');
    window.sessionStorage.setItem(DEMO_TOUR_KEY, '0');
  } catch {}
  resetDemoStore();
  window.location.assign(path);
}

export function leaveDemo(path = '/signin') {
  try {
    window.sessionStorage.removeItem(FLAG);
    window.sessionStorage.removeItem(DEMO_TOUR_KEY);
  } catch {}
  resetDemoStore();
  window.location.assign(path);
}

/** Start the guided tour again from its first step. */
export function restartDemoTour() {
  try { window.sessionStorage.setItem(DEMO_TOUR_KEY, '0'); } catch {}
  window.dispatchEvent(new Event(DEMO_TOUR_EVENT));
}
