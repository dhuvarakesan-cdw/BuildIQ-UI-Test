import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import ActivityRings from '../components/activity/ActivityRings.jsx';
import WeeklyActivity from '../components/activity/WeeklyActivity.jsx';
import { Button, Dialog, Error, Icon, MetricCard, Panel } from '../components/ui/index.jsx';
import { WorkoutArtwork } from '../components/workouts/WorkoutCard.jsx';
import WorkoutDetails from '../components/workouts/WorkoutDetails.jsx';
import { ACTIVITY_TYPES } from '../content/activityRules.js';
import { selectSuggestedWorkout } from '../content/workouts.js';
import { selectDailyActivity, selectExerciseStreak } from '../domain/activity.js';
import { date, durationMinutes, formatActivityNumber, shortDate } from '../formats.js';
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

const formSpecs = {
  activity: {
    title: 'Log Activity', save: 'Save activity', action: 'append-manual-activity',
    fields: [
      { name: 'activityType', label: 'Activity type', options: ACTIVITY_TYPES },
      { name: 'durationMinutes', label: 'Duration (min)' },
      { name: 'steps', label: 'Steps (optional)', optional: true },
      { name: 'activeCalories', label: 'Active calories (kcal, optional)', optional: true },
    ],
  },
  targets: {
    title: 'Edit Daily Goals', save: 'Save goals', action: 'set-targets',
    fields: [
      { name: 'move', label: 'Move (kcal)' },
      { name: 'exercise', label: 'Exercise (min)' },
      { name: 'stand', label: 'Stand (hr)' },
    ],
  },
};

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

function ActivityForm({ mode, today, targets, store, onClose, returnFocusRef }) {
  const id = useId();
  const [errors, setErrors] = useState({});
  const spec = formSpecs[mode];
  const isLog = mode === 'activity';

  function save(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = Object.fromEntries(spec.fields.map(({ name }) => [
      name, form.elements.namedItem(name).validity.badInput ? 'invalid' : data.get(name),
    ]));
    const result = store.dispatch({ type: spec.action, [mode]: values });
    if (result.ok) {
      onClose();
    } else {
      setErrors(result.fieldErrors ?? { form: 'Changes could not be saved.' });
    }
  }

  return (
    <Dialog open title={spec.title} onClose={onClose} returnFocusRef={returnFocusRef}
      primaryAction={{ label: spec.save, form: id }}>
      <p className="dialog-body">
        {isLog ? `Record activity for ${date(today)}. Steps and active calories are optional.`
          : 'Change your targets without changing recorded activity. Stand uses sample data only.'}
      </p>
      <form className="form-grid" id={id} noValidate onSubmit={save}>
        {spec.fields.map(({ name, label, optional, options }) => {
          const inputId = `${id}-${name}`;
          const inputProps = {
            id: inputId,
            name,
            className: 'input',
            required: !optional,
            'aria-invalid': Boolean(errors[name]),
            'aria-describedby': errors[name] ? `${inputId}-error` : undefined,
          };
          return (
            <div className="field" key={name}>
              <label htmlFor={inputId}>{label}</label>
              {options ? (
                <select {...inputProps} defaultValue="">
                  <option value="">Choose an activity</option>
                  {Object.entries(options).map(([value, text]) => (
                    <option key={value} value={value}>{text}</option>
                  ))}
                </select>
              ) : (
                <input {...inputProps} type="number" inputMode="numeric" min={optional ? 0 : 1}
                  step="1" defaultValue={isLog ? '' : targets[name]} />
              )}
              {errors[name] && <Error id={`${inputId}-error`}>{errors[name]}</Error>}
            </div>
          );
        })}
        {errors.form && <Error>{errors.form}</Error>}
      </form>
    </Dialog>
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
      {Object.hasOwn(formSpecs, dialog) && (
        <ActivityForm key={dialog} mode={dialog} today={today} targets={snapshot.targets}
          store={store} onClose={closeDialog} returnFocusRef={trigger} />
      )}
    </section>
  );
}
