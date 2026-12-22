import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Icon, Notice } from './components/ui/index.jsx';
import { badgeCatalog } from './content/badges.js';
import { date } from './formats.js';
import Achievements from './pages/Achievements.jsx';
import LiveSession from './pages/LiveSession.jsx';
import Progress from './pages/Progress.jsx';
import Today from './pages/Today.jsx';
import Workouts from './pages/Workouts.jsx';
import { RouteView, routes, useHashRoute } from './routing.jsx';
import { appStore, useAppState } from './store/appStore.js';

function Brand() {
  return (
    <div className="brand">
      <span className="brand-symbol"><Icon name="pulse" /></span>
      <span>Pulse</span>
    </div>
  );
}

const storeRoutes = ['today', 'live-session', 'progress', 'achievements'];

function PersistenceWarning({ persistence }) {
  const { status, warning } = persistence;

  return (
    <div role="status">
      {warning && (
        <Notice role={undefined}>
          {warning}
          {status === 'invalid' && ' Clear this site’s data and reload to save changes again.'}
        </Notice>
      )}
    </div>
  );
}

function UnlockNotice({ freshUnlockIds }) {
  const unlocked = badgeCatalog.filter(({ id, sample }) => !sample && freshUnlockIds.includes(id));
  const noticeKey = unlocked.map(({ id }) => id).join(' ');

  return (
    <div role="status" aria-atomic="true" aria-label="Badge unlocks">
      {unlocked.length > 0 && (
        <Notice key={noticeKey} role={undefined} style={{ animation: 'unlock 750ms ease' }}>
          {unlocked.length === 1 ? 'Badge unlocked: ' : 'Badges unlocked: '}
          {unlocked.map(({ title }) => title).join(', ')}
        </Notice>
      )}
    </div>
  );
}

export default function App({ views, store = appStore }) {
  const current = useHashRoute();
  const { snapshot, persistence, freshUnlockIds } = useAppState(store);
  const { theme } = snapshot;
  const [topDate] = useState(() => date(new Date()));
  const dark = theme === 'dark';
  const mainRef = useRef(null);
  const previousRoute = useRef(current);

  useEffect(() => store.connectSessionBrowser(window, document), [store]);

  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const previous = style.colorScheme;
    style.colorScheme = theme;
    return () => { style.colorScheme = previous; };
  }, [theme]);

  useEffect(() => {
    if (previousRoute.current !== current) {
      previousRoute.current = current;
      const { endConfirmation, snapshot: { checkpoint } } = store.getState();
      if (current.id !== 'live-session' && endConfirmation && checkpoint) {
        store.dispatch({ type: 'cancel-end-confirmation', sessionId: checkpoint.sessionId });
      }
      const main = mainRef.current;
      (main.querySelector('#page-title') ?? main).focus();
    }
  }, [current, store]);

  function skipToContent(event) {
    event.preventDefault();
    mainRef.current.focus();
  }

  return (
    <>
      <a className="skip btn btn-primary" href="#main" onClick={skipToContent}>Skip to content</a>
      <div className="shell">
        <header className="top">
          <Brand />
          <div className="context"><Icon name={current.icon} /><span>{current.label}</span></div>
          <div className="top-right">
            <span className="top-date">{topDate}</span>
            <Button
              variant="icon"
              aria-label="Dark theme"
              aria-pressed={dark}
              onClick={() => store.dispatch({ type: 'set-theme', theme: dark ? 'light' : 'dark' })}
            >
              <Icon name={dark ? 'sun' : 'moon'} />
            </Button>
          </div>
        </header>
        <aside className="rail">
          <Brand />
          <p className="eyebrow rail-caption">Activity space</p>
          <nav className="nav" aria-label="Activity">
            {routes.map(({ id, label, icon }) => (
              <a key={id} href={`#/${id}`} aria-current={id === current.id ? 'page' : undefined}>
                <Icon name={icon} /><span>{label}</span>
              </a>
            ))}
          </nav>
        </aside>
        <main id="main" ref={mainRef} tabIndex={-1}>
          <PersistenceWarning persistence={persistence} />
          <UnlockNotice freshUnlockIds={freshUnlockIds} />
          {current.id === 'today' && !views?.today && <Today store={store} />}
          {current.id === 'live-session' && !views?.['live-session'] && <LiveSession store={store} />}
          {current.id === 'progress' && !views?.progress && <Progress store={store} />}
          {current.id === 'achievements' && !views?.achievements
            && <Achievements snapshot={snapshot} />}
          {(!storeRoutes.includes(current.id) || views?.[current.id])
            && <RouteView key={current.id} route={current} views={{ workouts: Workouts, ...views }} />}
        </main>
      </div>
    </>
  );
}
