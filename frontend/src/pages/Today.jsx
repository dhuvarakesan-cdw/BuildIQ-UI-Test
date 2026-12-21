import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import ActivityRings from '../components/activity/ActivityRings.jsx';
import EditDailyGoals from '../components/activity/EditDailyGoals.jsx';
import LogActivity from '../components/activity/LogActivity.jsx';
import WeeklyActivity from '../components/activity/WeeklyActivity.jsx';
import { Button, Icon, MetricCard, Panel } from '../components/ui/index.jsx';
import { WorkoutArtwork } from '../components/workouts/WorkoutCard.jsx';
import WorkoutDetails from '../components/workouts/WorkoutDetails.jsx';
import { selectSuggestedWorkout } from '../content/workouts.js';
import { selectDailyActivity, selectExerciseStreak } from '../domain/activity.js';
import { durationMinutes, formatActivityNumber, shortDate } from '../formats.js';
import { appStore, useAppState } from '../store/appStore.js';
import { localDateKey } from '../store/localDate.js';

const motionQuery = '(prefers-reduced-motion: reduce)';
const countDurationMs = 660;

const metrics = [
  { field: 'steps', label: 'Steps', icon: 'steps', tone: 'info', caption: 'Recorded today' },
  { field: 'activeCalories', label: 'Active calories', unit: 'kcal', icon: 'flame', tone: 'move',
    caption: 'Contributes to Move' },
  { field: 'heartRateBpm', label: 'Heart rate', unit: 'bpm', icon: 'heart', tone: 'move' },
  { field: 'sleepHours', label: 'Sleep', unit: 'hr', icon: 'moon' },
];

function useLocalToday() {
  const [today, setToday] = useState(() => localDateKey(new Date()));

  useEffect(() => {
    let timer;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      setToday(localDateKey(now));
      const nextMidnight = new Date(now);
      nextMidnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, nextMidnight.getTime() - now.getTime());
    }

    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return today;
}

function subscribeMotion(onChange) {
  const query = window.matchMedia?.(motionQuery);
  query?.addEventListener?.('change', onChange);
  return () => query?.removeEventListener?.('change', onChange);
}

function prefersReducedMotion() {
  return window.matchMedia?.(motionQuery).matches ?? true;
}

function useCountProgress() {
  const reduced = useSyncExternalStore(subscribeMotion, prefersReducedMotion);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (reduced) return undefined;

    let startTime;
    let frame;
    function advance(timestamp) {
      startTime ??= timestamp;
      const fraction = Math.min(1, (timestamp - startTime) / countDurationMs);
      setProgress(1 - (1 - fraction) ** 3);
      if (fraction < 1) frame = window.requestAnimationFrame(advance);
    }

    frame = window.requestAnimationFrame(advance);
    return () => window.cancelAnimationFrame(frame);
  }, [reduced]);

  return reduced ? 1 : progress;
}

function DailyMetrics({ day }) {
  const [initialDay] = useState(day);
  const progress = useCountProgress();

  return (
    <section className="section">
      <div className="section-head">
        <h2>Daily metrics</h2>
        <span className="muted">{shortDate(day.date)}</span>
      </div>
      <div className="metrics">
        {metrics.map(({ field, label, unit, icon, tone, caption }) => {
          const value = day[field];
          const counting = value !== null && value > 0 && progress < 1
            && day.date === initialDay.date && value === initialDay[field];
          let displayed = 'Unavailable';
          if (value !== null) displayed = formatActivityNumber(value);

          return (
            <MetricCard key={field} title={label} unit={value === null ? undefined : unit}
              icon={<Icon name={icon} />} iconTone={tone} value={counting ? (
                <>
                  <span className="assistive">{displayed}</span>
                  <span aria-hidden="true">
                    {formatActivityNumber(Number.isInteger(value)
                      ? Math.floor(value * progress) : value * progress)}
                  </span>
                </>
              ) : displayed}>
              {caption && <p className="card-body">{caption}</p>}
            </MetricCard>
          );
        })}
      </div>
    </section>
  );
}

export default function Today({ store = appStore }) {
  const { snapshot } = useAppState(store);
  const today = useLocalToday();
  const [dialog, setDialog] = useState(null);
  const trigger = useRef(null);
  const day = selectDailyActivity(snapshot, today);
  const streak = selectExerciseStreak(snapshot, today);
  const suggestion = selectSuggestedWorkout();

  function openDialog(event, mode) {
    trigger.current = event.currentTarget;
    setDialog(mode);
  }

  function closeDialog() {
    setDialog(null);
  }

  return (
    <section data-screen="today">
      <header className="head">
        <div>
          <p className="eyebrow">Daily activity</p>
          <h1 id="page-title" tabIndex={-1}>Today</h1>
          <p>See where you stand and what to do next.</p>
        </div>
        <div className="actions">
          <Button variant="primary" onClick={(event) => openDialog(event, 'activity')}>
            <Icon name="plus" />Log activity
          </Button>
        </div>
      </header>
      <div className="split">
        <ActivityRings day={day} targets={snapshot.targets}
          onEdit={(event) => openDialog(event, 'targets')} />
        <div className="side-stack">
          <Panel as="article" className="feature">
            <WorkoutArtwork />
            <div className="card-kicker">Suggested workout</div>
            <h2 className="card-title">{suggestion.name}</h2>
            <p className="card-body">
              {durationMinutes(suggestion.durationMs)} · {suggestion.difficulty}
            </p>
            <Button onClick={(event) => openDialog(event, 'workout')}>
              <Icon name="arrow" />View workout
            </Button>
          </Panel>
          <Panel as="article" className="streak">
            <div className="row">
              <div className="metric-icon warm"><Icon name="flame" /></div>
              <div>
                <h2 className="card-title">{formatActivityNumber(streak)}-day exercise streak</h2>
                {day.exerciseMs > 0 && <p className="card-body">Today counts toward your streak.</p>}
              </div>
            </div>
          </Panel>
        </div>
      </div>
      <DailyMetrics day={day} />
      <WeeklyActivity snapshot={snapshot} today={today} />
      <WorkoutDetails open={dialog === 'workout'} workout={suggestion} onClose={closeDialog}
        returnFocusRef={trigger} />
      {dialog === 'activity' && (
        <LogActivity today={today} store={store} onClose={closeDialog} returnFocusRef={trigger} />
      )}
      {dialog === 'targets' && (
        <EditDailyGoals targets={snapshot.targets} store={store} onClose={closeDialog}
          returnFocusRef={trigger} />
      )}
    </section>
  );
}
