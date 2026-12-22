import { useId, useRef, useState } from 'react';
import ConfirmEndingSession from '../components/session/ConfirmEndingSession.jsx';
import SessionSummary from '../components/session/SessionSummary.jsx';
import { Button, Error as ErrorMessage, Icon, Notice, Panel, Tag } from '../components/ui/index.jsx';
import { getWorkoutById } from '../content/workouts.js';
import { activeDuration, countdown, durationMinutesSeconds } from '../formats.js';
import { appStore, useAppState } from '../store/appStore.js';

function BrowseWorkouts({ children }) {
  return (
    <Panel className="empty">
      <div className="metric-icon"><Icon name="timer" /></div>
      {children}
      <Button variant="primary" onClick={() => { window.location.hash = '#/workouts'; }}>
        <Icon name="arrow" /><span>Browse workouts</span>
      </Button>
    </Panel>
  );
}

function CountdownRing({ remainingMs, durationMs }) {
  const gradientId = useId();
  return (
    <>
      <svg className="timer-ring" viewBox="0 0 220 220" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="8%" y1="0%" x2="92%" y2="100%">
            <stop className="timer-start" />
            <stop className="timer-mid" offset="55%" />
            <stop className="timer-end" offset="100%" />
          </linearGradient>
        </defs>
        <circle className="ring ring-track" cx="110" cy="110" r="95" strokeWidth="15" />
        <circle
          className="ring ring-fill exercise-ink"
          cx="110" cy="110" r="95" strokeWidth="15" pathLength="100"
          stroke={`url(#${gradientId})`}
          style={{ '--ring-val': 100 * remainingMs / durationMs }}
        />
        <text className="ring-num" x="110" y="113" textAnchor="middle">
          {countdown(remainingMs)}
        </text>
        <text className="ring-cap" x="110" y="133" textAnchor="middle">TIME REMAINING</text>
      </svg>
      <span className="assistive" role="timer" aria-label="Time remaining">
        {activeDuration(Math.ceil(remainingMs / 1_000) * 1_000)} remaining
      </span>
    </>
  );
}

function ActiveSession({ workout, checkpoint, status, restored, endConfirmation, store }) {
  const { exerciseIndex, remainingMs, sessionId } = checkpoint;
  const { name, exercises, durationMs } = workout;
  const current = exercises[exerciseIndex];
  const next = exercises[exerciseIndex + 1];
  const running = status === 'running';
  const elapsedSequence = exercises.slice(0, exerciseIndex + 1)
    .reduce((total, exercise) => total + exercise.durationMs, 0) - remainingMs;
  const percent = Math.max(0, Math.min(100, Math.floor(100 * elapsedSequence / durationMs)));
  const endRef = useRef(null);
  const [error, setError] = useState(null);

  function dispatch(type) {
    const result = store.dispatch({ type, sessionId, exerciseIndex });
    setError(result.ok ? null : result.error);
  }

  return (
    <div className="session">
      <Panel as="article" className="session-stage" aria-label="Workout timer">
        <div className="row spread" style={{ width: '100%' }}>
          <span className="eyebrow">Exercise {exerciseIndex + 1} of {exercises.length}</span>
          <Tag tone="accent" role="status">{running ? 'In progress' : 'Paused'}</Tag>
        </div>
        {restored && <Notice>Session restored. Select Resume to continue.</Notice>}
        <CountdownRing key={exerciseIndex} remainingMs={remainingMs} durationMs={current.durationMs} />
        <div aria-live="polite">
          <div className="exercise-copy" key={exerciseIndex}>
            <p className="eyebrow">Current exercise</p>
            <h2>{current.name}</h2>
            <p className="card-body">
              {next ? `Up next: ${next.name} · ${durationMinutesSeconds(next.durationMs)}` : 'Final exercise'}
            </p>
          </div>
        </div>
        <progress className="session-progress" aria-label="Workout sequence progress" max={100} value={percent} />
        <small>{percent}% through the sequence</small>
        {error && (
          <ErrorMessage>
            {error === 'invalid-checkpoint'
              ? 'The saved session no longer matches the workout catalog. Browse workouts to discard it.'
              : 'The session could not be updated. Please try again.'}
          </ErrorMessage>
        )}
        {error === 'invalid-checkpoint' && (
          <Button onClick={() => { window.location.hash = '#/workouts'; }}>Browse workouts</Button>
        )}
        <div className="actions session-controls">
          <Button variant="primary" onClick={() => dispatch(running ? 'pause-session' : 'resume-session')}>
            {running ? 'Pause' : 'Resume'}
          </Button>
          <Button onClick={() => dispatch('skip-exercise')}>Skip</Button>
          <Button ref={endRef} variant="ghost" onClick={() => dispatch('open-end-confirmation')}>End</Button>
        </div>
      </Panel>
      <ConfirmEndingSession
        open={Boolean(endConfirmation)}
        workoutName={name}
        returnFocusRef={endRef}
        onCancel={() => dispatch('cancel-end-confirmation')}
        onEnd={() => dispatch('finalize-session')}
      />
    </div>
  );
}

export default function LiveSession({ store = appStore }) {
  const {
    snapshot: { checkpoint }, sessionStatus, sessionTiming, endConfirmation, summary,
  } = useAppState(store);
  const workout = getWorkoutById(checkpoint?.workoutId ?? summary?.workoutId);
  const active = workout?.exercises[checkpoint?.exerciseIndex];

  return (
    <section data-screen="live-session">
      <header className="head">
        <div>
          <p className="eyebrow">{summary ? 'Workout summary' : 'Guided workout'}</p>
          <h1 id="page-title" tabIndex={-1}>Live Session</h1>
          <p>{workout?.name ?? 'Follow a workout one exercise at a time.'}</p>
        </div>
      </header>
      {checkpoint && active && (
        <ActiveSession
          key={checkpoint.sessionId}
          workout={workout}
          checkpoint={checkpoint}
          status={sessionStatus}
          restored={!sessionTiming}
          endConfirmation={endConfirmation}
          store={store}
        />
      )}
      {checkpoint && !active && (
        <BrowseWorkouts>
          <h2 className="card-title">Saved session unavailable</h2>
          <p className="card-body">Browse workouts to discard the unusable saved session.</p>
        </BrowseWorkouts>
      )}
      {!checkpoint && summary && <SessionSummary key={summary.sessionId} summary={summary} />}
      {!checkpoint && !summary && (
        <BrowseWorkouts>
          <h2 className="card-title">No workout in progress</h2>
          <p className="card-body">Choose a workout to start a guided session.</p>
        </BrowseWorkouts>
      )}
    </section>
  );
}
