import { useSyncExternalStore } from 'react';

export const routes = [
  { id: 'today', label: 'Today', icon: 'home' },
  { id: 'workouts', label: 'Workouts', icon: 'dumbbell' },
  { id: 'live-session', label: 'Live Session', icon: 'timer' },
  { id: 'progress', label: 'Progress', icon: 'chart' },
  { id: 'achievements', label: 'Achievements', icon: 'trophy' },
];

function subscribe(onChange) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function getRoute() {
  return routes.find(({ id }) => window.location.hash === `#/${id}`) ?? routes[0];
}

export function useHashRoute() {
  return useSyncExternalStore(subscribe, getRoute);
}

export function RouteView({ route, views = {} }) {
  const View = views[route.id];
  if (View) {
    return <View />;
  }

  return <h1 id="page-title" tabIndex={-1}>{route.label}</h1>;
}
