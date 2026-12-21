import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Icon } from './components/ui/index.jsx';
import { date } from './formats.js';
import { RouteView, routes, useHashRoute } from './routing.jsx';

function Brand() {
  return (
    <div className="brand">
      <span className="brand-symbol"><Icon name="pulse" /></span>
      <span>Pulse</span>
    </div>
  );
}

export default function App({ views, themeBinding }) {
  const current = useHashRoute();
  const [localTheme, setLocalTheme] = useState('light');
  const [topDate] = useState(() => date(new Date()));
  const theme = themeBinding?.theme ?? localTheme;
  const setTheme = themeBinding?.setTheme ?? setLocalTheme;
  const dark = theme === 'dark';
  const mainRef = useRef(null);
  const previousRoute = useRef(current);

  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const previous = style.colorScheme;
    style.colorScheme = theme;
    return () => { style.colorScheme = previous; };
  }, [theme]);

  useEffect(() => {
    if (previousRoute.current !== current) {
      previousRoute.current = current;
      const main = mainRef.current;
      (main.querySelector('#page-title') ?? main).focus();
    }
  }, [current]);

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
              onClick={() => setTheme(dark ? 'light' : 'dark')}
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
          <RouteView key={current.id} route={current} views={views} />
        </main>
      </div>
    </>
  );
}
