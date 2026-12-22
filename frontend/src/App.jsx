import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Icon, Notice } from './components/ui/index.jsx';
import { date } from './formats.js';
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

export default function App({ views, store = appStore }) {
  const current = useHashRoute();
  const { snapshot: { theme }, persistence } = useAppState(store);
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
          {current.id === 'today' && !views?.today && <Today store={store} />}
          {current.id === 'live-session' && !views?.['live-session'] && <LiveSession store={store} />}
          {current.id === 'progress' && !views?.progress && <Progress store={store} />}
          {(!['today', 'live-session', 'progress'].includes(current.id) || views?.[current.id])
            && <RouteView key={current.id} route={current} views={{ workouts: Workouts, ...views }} />}
        </main>
      </div>
    </>
  );
}
