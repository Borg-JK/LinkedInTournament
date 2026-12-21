// components/InstallShots.jsx
// The pictures on /install: each step drawn as a phone screen — the browser
// as it looks on that phone, with a ring on the thing to tap. Drawn rather
// than real screenshots so they stay sharp at any size, show this app's own
// name and icon, and don't go stale with every browser release in quite the
// same way. Purely illustrative: everything here is aria-hidden, and the
// step text next to each picture says the same thing in words.

const ICON = '/icons/apple-touch-icon.png';
const HOST = 'linked-in-tournament.vercel.app';

// A ring around the thing to tap.
function Tap({ children, className = '' }) {
  return <span className={`ishot-tap ${className}`}>{children}</span>;
}

function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5v10h14V11h-1" />
    </svg>
  );
}
function PlusSquareGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" />
    </svg>
  );
}
function Dots({ vertical = false }) {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
      {vertical
        ? <><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></>
        : <><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></>}
    </svg>
  );
}

function Phone({ os, children }) {
  return (
    <div className={`ishot-phone ishot-${os}`} aria-hidden="true">
      <div className="ishot-screen">
        <div className="ishot-status">
          <span>9:41</span>
          <span className="ishot-camera" />
          <span className="ishot-status-right">▮▮▮ ▰</span>
        </div>
        {children}
      </div>
    </div>
  );
}

// This app, as it looks in the browser behind the menus.
function Site({ dim = false }) {
  return (
    <div className={`ishot-site${dim ? ' ishot-dim' : ''}`}>
      <div className="ishot-site-bar">LinkedIn Tournament</div>
      <div className="ishot-site-body">
        <div className="ishot-site-line ishot-w60" />
        <div className="ishot-site-card"><span className="ishot-q" /><span className="ishot-site-line ishot-w40" /></div>
        <div className="ishot-site-card"><span className="ishot-t" /><span className="ishot-site-line ishot-w50" /></div>
        <div className="ishot-site-card"><span className="ishot-z" /><span className="ishot-site-line ishot-w30" /></div>
      </div>
    </div>
  );
}

// ── iPhone ──────────────────────────────────────────────────────────────

// Safari's bottom bar (iOS 26 and later): back, the address, and •••.
function SafariBar({ tapMore = false }) {
  return (
    <div className="ishot-safari-bar">
      <span className="ishot-round">‹</span>
      <span className="ishot-safari-url">{HOST}</span>
      {tapMore ? <Tap className="ishot-round-tap"><span className="ishot-round"><Dots /></span></Tap> : <span className="ishot-round"><Dots /></span>}
    </div>
  );
}

// Chrome's address bar on an iPhone, Share at its right-hand end.
function ChromeIosBar({ tapShare = false }) {
  const share = <span className="ishot-icon-btn"><ShareGlyph /></span>;
  return (
    <div className="ishot-chrome-ios-bar">
      <span className="ishot-chrome-omni">
        <span className="ishot-lock">🔒</span>
        <span className="ishot-omni-url">{HOST}</span>
        {tapShare ? <Tap>{share}</Tap> : share}
      </span>
    </div>
  );
}
function ChromeIosToolbar() {
  return (
    <div className="ishot-chrome-ios-toolbar">
      <span>‹</span><span>›</span><span>+</span><span className="ishot-tabcount">3</span><span><Dots /></span>
    </div>
  );
}

// The iPhone share sheet, which Safari and Chrome both open.
function IosShareSheet({ rows }) {
  return (
    <div className="ishot-sheet">
      <div className="ishot-sheet-head">
        <img src={ICON} alt="" className="ishot-sheet-icon" />
        <div>
          <div className="ishot-sheet-title">LinkedIn Tournament</div>
          <div className="ishot-sheet-sub">{HOST}</div>
        </div>
      </div>
      <div className="ishot-sheet-apps">
        {['#2f9bf7', '#34c759', '#3b82f6', '#f5c518'].map(c => <span key={c} style={{ background: c }} />)}
      </div>
      <div className="ishot-sheet-list">
        {rows.map(([label, tap]) => {
          const row = (
            <div className="ishot-sheet-row">
              <span>{label}</span>
              {label === 'Add to Home Screen' ? <PlusSquareGlyph /> : <span className="ishot-row-glyph" />}
            </div>
          );
          return tap ? <Tap key={label} className="ishot-tap-row">{row}</Tap> : <div key={label}>{row}</div>;
        })}
      </div>
    </div>
  );
}

function IosAddSheet() {
  return (
    <div className="ishot-sheet ishot-sheet-tall">
      <div className="ishot-add-nav">
        <span className="ishot-ios-link">Cancel</span>
        <span className="ishot-add-title">Add to Home Screen</span>
        <Tap><span className="ishot-ios-link ishot-bold">Add</span></Tap>
      </div>
      <div className="ishot-add-card">
        <img src={ICON} alt="" className="ishot-add-icon" />
        <div className="ishot-add-fields">
          <div className="ishot-add-name">LT Games</div>
          <div className="ishot-sheet-sub">{HOST}</div>
        </div>
      </div>
      <div className="ishot-add-card ishot-add-toggle-row">
        <span>Open as Web App</span>
        <span className="ishot-toggle" />
      </div>
      <p className="ishot-add-note">An icon will be added to your Home Screen so you can quickly access this website.</p>
    </div>
  );
}

function HomeScreen({ os }) {
  const apps = ['#ff9f0a', '#34c759', '#0a84ff', '#ff375f', '#5e5ce6', '#64d2ff', '#ffd60a'];
  return (
    <div className={`ishot-home ishot-home-${os}`}>
      <div className="ishot-home-grid">
        {apps.map((c, i) => <span key={i} className="ishot-home-app"><span style={{ background: c }} /><i /></span>)}
        <Tap className="ishot-tap-app">
          <span className="ishot-home-app ishot-home-ours"><img src={ICON} alt="" /><b>LT Games</b></span>
        </Tap>
      </div>
      <div className="ishot-home-dock">
        {['#34c759', '#0a84ff', '#ff9f0a', '#ff375f'].map(c => <span key={c} style={{ background: c }} />)}
      </div>
    </div>
  );
}

const SHARE_ROWS_SAFARI = [['Copy'], ['Add to Reading List'], ['Add Bookmark'], ['Add to Favorites'], ['Add to Home Screen', true]];
const SHARE_ROWS_CHROME = [['Copy'], ['Add to Reading List'], ['Add Bookmark'], ['Find on Page'], ['Add to Home Screen', true]];

// ── Android ─────────────────────────────────────────────────────────────

function ChromeAndroidBar({ tapMenu = false }) {
  const menu = <span className="ishot-icon-btn"><Dots vertical /></span>;
  return (
    <div className="ishot-chrome-and-bar">
      <span className="ishot-house">⌂</span>
      <span className="ishot-chrome-omni ishot-and-omni"><span className="ishot-omni-url">{HOST}</span></span>
      <span className="ishot-tabcount">3</span>
      {tapMenu ? <Tap>{menu}</Tap> : menu}
    </div>
  );
}

function ChromeAndroidMenu() {
  const items = ['New tab', 'New Incognito tab', 'History', 'Downloads', 'Bookmarks', 'Recent tabs', 'Share…', 'Find in page'];
  return (
    <div className="ishot-and-menu">
      <div className="ishot-and-menu-icons"><span>→</span><span>☆</span><span>⤓</span><span>ⓘ</span><span>↻</span></div>
      {items.map(i => <div key={i} className="ishot-and-item">{i}</div>)}
      <Tap className="ishot-tap-row"><div className="ishot-and-item ishot-bold">Add to Home screen</div></Tap>
    </div>
  );
}

function ChromeAndroidInstall() {
  return (
    <div className="ishot-and-dialog">
      <div className="ishot-and-dialog-title">Install app</div>
      <div className="ishot-and-dialog-app">
        <img src={ICON} alt="" />
        <div>
          <div className="ishot-add-name">LT Games</div>
          <div className="ishot-sheet-sub">{HOST}</div>
        </div>
      </div>
      <div className="ishot-and-dialog-actions">
        <span>Cancel</span>
        <Tap><span className="ishot-and-install">Install</span></Tap>
      </div>
    </div>
  );
}

// Each guide: the steps in order, a picture for each.
export const GUIDES = {
  'ios-safari': [
    {
      title: 'Tap ••• then Share',
      text: <>In the bar at the bottom of Safari, tap <b>•••</b>, then <b>Share</b>. On older iPhones the Share button (a square with an arrow up) sits right in the bottom bar.</>,
      shot: (
        <Phone os="ios">
          <Site dim />
          <div className="ishot-ios-pop">
            <Tap className="ishot-tap-row"><div className="ishot-pop-row ishot-bold"><span>Share</span><ShareGlyph /></div></Tap>
            <div className="ishot-pop-row"><span>Add to Bookmarks</span></div>
            <div className="ishot-pop-row"><span>Find on Page</span></div>
          </div>
          <SafariBar tapMore />
        </Phone>
      ),
    },
    {
      title: 'Add to Home Screen',
      text: <>Scroll down the list and tap <b>Add to Home Screen</b>. Don&apos;t see it? Tap <b>Edit Actions</b> at the very bottom and add it.</>,
      shot: <Phone os="ios"><Site dim /><IosShareSheet rows={SHARE_ROWS_SAFARI} /></Phone>,
    },
    {
      title: 'Tap Add',
      text: <>Leave <b>Open as Web App</b> switched on, then tap <b>Add</b> in the top right.</>,
      shot: <Phone os="ios"><Site dim /><IosAddSheet /></Phone>,
    },
  ],
  'ios-chrome': [
    {
      title: 'Tap Share',
      text: <>Tap the <b>Share</b> button (a square with an arrow up) at the right end of Chrome&apos;s address bar — at the top, or at the bottom if you moved it there.</>,
      shot: <Phone os="ios"><ChromeIosBar tapShare /><Site /><ChromeIosToolbar /></Phone>,
    },
    {
      title: 'Add to Home Screen',
      text: <>Scroll down the list and tap <b>Add to Home Screen</b>.</>,
      shot: <Phone os="ios"><ChromeIosBar /><Site dim /><IosShareSheet rows={SHARE_ROWS_CHROME} /></Phone>,
    },
    {
      title: 'Tap Add',
      text: <>If you see <b>Open as Web App</b>, leave it on. Then tap <b>Add</b> in the top right.</>,
      shot: <Phone os="ios"><Site dim /><IosAddSheet /></Phone>,
    },
  ],
  'android-chrome': [
    {
      title: 'Open the ⋮ menu',
      text: <>Tap the three dots <b>⋮</b> at the top right of Chrome.</>,
      shot: <Phone os="android"><ChromeAndroidBar tapMenu /><Site /></Phone>,
    },
    {
      title: 'Add to Home screen',
      text: <>Tap <b>Add to Home screen</b>. On some phones it&apos;s called <b>Install app</b>.</>,
      shot: <Phone os="android"><ChromeAndroidBar /><Site dim /><ChromeAndroidMenu /></Phone>,
    },
    {
      title: 'Tap Install',
      text: <>Tap <b>Install</b>. If you&apos;re asked to choose, pick <b>Install</b> rather than <b>Create shortcut</b>.</>,
      shot: <Phone os="android"><ChromeAndroidBar /><Site dim /><ChromeAndroidInstall /></Phone>,
    },
  ],
};

export function FinalShot({ os }) {
  return <Phone os={os}><HomeScreen os={os} /></Phone>;
}
