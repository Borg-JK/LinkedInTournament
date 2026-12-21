// pages/install.jsx
// Get the app: how to put this site on your phone's home screen, so it
// opens full screen like any other app — for most people that's the
// difference between using it every day and forgetting it exists. One guide
// per phone and browser, opened on the one you're holding; on Android
// Chrome, an Install button does it in one tap.
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../lib/useAuth';
import AppShell from '../components/AppShell';
import { GUIDES, FinalShot } from '../components/InstallShots';

const PLATFORMS = [
  { id: 'ios-safari', phone: 'iPhone', browser: 'Safari' },
  { id: 'ios-chrome', phone: 'iPhone', browser: 'Chrome' },
  { id: 'android-chrome', phone: 'Android', browser: 'Chrome' },
];

// Chrome on Android offers its own install dialog, but only once, early,
// and only to whoever is listening — so listen from the moment this page's
// code loads rather than from when the component mounts.
let deferredPrompt = null;
const promptListeners = new Set();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredPrompt = e;
    promptListeners.forEach(fn => fn(e));
  });
}

// Which guide fits the phone and browser this is, or null on a computer.
function detectPlatform() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS/.test(ua) ? 'ios-chrome' : 'ios-safari';
  if (/Android/.test(ua)) return 'android-chrome';
  return null;
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

export default function Install() {
  const { user, profile, profileChecked, loading: authLoading } = useAuth();
  const router = useRouter();
  const [platform, setPlatform] = useState('ios-safari');
  const [here, setHere] = useState(undefined); // the detected platform: null on a computer
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState(null);

  useEffect(() => {
    if (authLoading || !profileChecked) return;
    if (!user) { router.replace('/signin'); return; }
    if (!profile) { router.replace('/onboarding'); return; }
  }, [authLoading, profileChecked, user, profile, router]);

  useEffect(() => {
    const detected = detectPlatform();
    setHere(detected);
    if (detected) setPlatform(detected);
    setInstalled(isStandalone());
    setPrompt(deferredPrompt);
    promptListeners.add(setPrompt);
    const onInstalled = () => { setPrompt(null); setInstalled(true); };
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      promptListeners.delete(setPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  async function installNow() {
    prompt.prompt();
    const { outcome } = await prompt.userChoice;
    deferredPrompt = null;
    setPrompt(null);
    if (outcome === 'accepted') setInstalled(true);
  }

  if (!profile) return null;

  const ios = platform.startsWith('ios');
  const steps = GUIDES[platform];

  return (
    <AppShell>
      <main className="app-main app-main-medium">
        <div className="hero">
          <div className="hero-eyebrow">On your phone</div>
          <h1>Get the app</h1>
          <p>
            Put LinkedIn Tournament on your home screen. It opens full screen like any other app —
            no browser bars, no hunting for the link — so entering your times takes a second.
          </p>
        </div>

        {installed ? (
          <section className="panel install-done" role="status">
            <h2>You&apos;re in the app ✓</h2>
            <p className="section-sub">This is the home-screen app already. Nothing more to do.</p>
          </section>
        ) : (
          <>
            {here === null && (
              <p className="install-desk-note">
                You&apos;re on a computer. Open <b>{typeof window !== 'undefined' ? window.location.host : ''}</b> on
                your phone and follow the steps for it below.
              </p>
            )}

            <div className="install-picker" role="tablist" aria-label="Your phone and browser">
              {PLATFORMS.map(p => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={platform === p.id}
                  className={`install-pick${platform === p.id ? ' active' : ''}`}
                  onClick={() => setPlatform(p.id)}
                >
                  <span className="install-pick-phone">{p.phone}</span>
                  <span className="install-pick-browser">{p.browser}{here === p.id ? ' · this phone' : ''}</span>
                </button>
              ))}
            </div>

            {platform === 'android-chrome' && prompt && (
              <section className="panel install-quick">
                <div>
                  <h2>One tap</h2>
                  <p className="section-sub">Chrome can install it for you right now.</p>
                </div>
                <button type="button" className="btn-sm install-quick-btn" onClick={installNow}>Install</button>
              </section>
            )}

            <ol className="install-steps">
              {steps.map((s, i) => (
                <li key={`${platform}-${i}`} className="install-step">
                  {s.shot}
                  <div className="install-step-text">
                    <span className="install-step-num">0{i + 1}</span>
                    <h2>{s.title}</h2>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
              <li className="install-step">
                <FinalShot os={ios ? 'ios' : 'android'} />
                <div className="install-step-text">
                  <span className="install-step-num">0{steps.length + 1}</span>
                  <h2>Open it from your home screen</h2>
                  <p>
                    Look for <b>LT Games</b> among your apps and open it from there from now on.
                    {ios && <> On an iPhone the app keeps its own sign-in, so you&apos;ll sign in once more inside it.</>}
                  </p>
                </div>
              </li>
            </ol>

            {platform === 'android-chrome' && (
              <p className="install-foot">
                Safari is iPhone only. On an Android phone with another browser (Samsung Internet, Firefox),
                look for <b>Add to Home screen</b> or <b>Install</b> in its menu — or open this page in Chrome.
              </p>
            )}
            {ios && (
              <p className="install-foot">
                Using another browser on your iPhone? Most have the same <b>Share → Add to Home Screen</b>.
                If yours doesn&apos;t, open this page in Safari.
              </p>
            )}
          </>
        )}
      </main>
    </AppShell>
  );
}
