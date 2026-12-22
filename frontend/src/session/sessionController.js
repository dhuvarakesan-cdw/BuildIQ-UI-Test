import { getWorkoutById } from '../content/workouts.js';

const SECOND_MS = 1_000;
const CHECKPOINT_TOLERANCE_MS = 0.000001;
const SESSION_ACTIONS = new Set([
  'start-session', 'tick-session', 'pause-session', 'resume-session', 'skip-exercise',
  'open-end-confirmation', 'cancel-end-confirmation', 'finalize-session', 'hide-session',
  'discard-invalid-checkpoint',
]);

export function isSessionAction(type) {
  return SESSION_ACTIONS.has(type);
}

function activeTimeBounds(workout, exerciseIndex, remainingMs) {
  const minimum = workout.exercises[exerciseIndex].durationMs - remainingMs;
  const maximum = workout.exercises.slice(0, exerciseIndex)
    .reduce((total, exercise) => total + exercise.durationMs, minimum);
  return { minimum, maximum };
}

function checkpointWorkout(checkpoint) {
  const workout = getWorkoutById(checkpoint.workoutId);
  const { exerciseIndex, remainingMs, activeMs } = checkpoint;
  const exercise = workout?.exercises[exerciseIndex];
  if (!exercise || remainingMs > exercise.durationMs) return undefined;

  const { minimum, maximum } = activeTimeBounds(workout, exerciseIndex, remainingMs);
  return activeMs >= minimum - CHECKPOINT_TOLERANCE_MS
    && activeMs <= maximum + CHECKPOINT_TOLERANCE_MS ? workout : undefined;
}

function displayedSeconds(remainingMs) {
  return Math.ceil(remainingMs / SECOND_MS);
}

function advance(workout, progress, elapsedMs) {
  let { exerciseIndex, remainingMs, activeMs } = progress;
  let availableMs = elapsedMs;
  while (availableMs >= remainingMs) {
    activeMs += remainingMs;
    availableMs -= remainingMs;
    exerciseIndex += 1;
    const nextExercise = workout.exercises[exerciseIndex];
    if (!nextExercise) return { activeMs, complete: true };
    remainingMs = nextExercise.durationMs;
  }
  return { exerciseIndex, remainingMs: remainingMs - availableMs, activeMs: activeMs + availableMs };
}

function publishProgress(snapshot, checkpoint, progress, startedAt, endConfirmation = null) {
  const { exerciseIndex, remainingMs, activeMs } = progress;
  return {
    snapshot: {
      ...snapshot,
      checkpoint: {
        ...checkpoint,
        exerciseIndex,
        remainingMs,
        activeMs,
      },
    },
    sessionStatus: startedAt === null ? 'paused' : 'running',
    sessionTiming: { ...progress, startedAt },
    endConfirmation,
  };
}

function startSession({ snapshot }, action, options) {
  const workout = getWorkoutById(action.workoutId);
  if (!workout?.exercises.length) return { error: 'unknown-workout' };
  if (snapshot.checkpoint) {
    if (!checkpointWorkout(snapshot.checkpoint)) return { error: 'invalid-checkpoint' };
    return { change: {} };
  }
  if (options.isHidden()) return { error: 'page-hidden' };

  const sessionId = options.createSessionId();
  if (options.usedSessionIds.has(sessionId)) return { error: 'reused-session-id' };
  const checkpoint = { sessionId, workoutId: workout.id };
  const progress = { exerciseIndex: 0, remainingMs: workout.exercises[0].durationMs, activeMs: 0 };
  return {
    change: {
      ...publishProgress(snapshot, checkpoint, progress, options.monotonicNow()),
      summary: null,
    },
  };
}

export function reduceSessionAction(state, action, options) {
  if (action.type === 'start-session') return startSession(state, action, options);

  const { snapshot, sessionStatus, sessionTiming, endConfirmation = null } = state;
  const { checkpoint } = snapshot;
  if (!checkpoint || checkpoint.sessionId !== action.sessionId
    || (action.workoutId !== undefined && action.workoutId !== checkpoint.workoutId)
    || (action.type === 'skip-exercise' && action.exerciseIndex === undefined)
    || (action.exerciseIndex !== undefined && action.exerciseIndex !== checkpoint.exerciseIndex)) {
    return { error: 'stale-session' };
  }
  const workout = checkpointWorkout(checkpoint);
  if (action.type === 'discard-invalid-checkpoint') {
    if (workout) return { error: 'recoverable-checkpoint' };
    return {
      change: {
        snapshot: { ...snapshot, checkpoint: null },
        sessionStatus: null,
        sessionTiming: null,
        endConfirmation: null,
      },
    };
  }
  if (!workout) return { error: 'invalid-checkpoint' };

  const { type } = action;
  const running = sessionStatus === 'running';
  const hiding = type === 'hide-session' || (type === 'tick-session' && options.isHidden());
  if ((endConfirmation && !hiding
    && type !== 'cancel-end-confirmation' && type !== 'finalize-session')
    || (!endConfirmation && (type === 'cancel-end-confirmation' || type === 'finalize-session'))
    || (running && type === 'resume-session')
    || (!running && (type === 'pause-session' || (type === 'tick-session' && !hiding)))) {
    return { error: 'invalid-transition' };
  }
  if (type === 'resume-session' && options.isHidden()) return { error: 'page-hidden' };

  const now = options.monotonicNow();
  const { exerciseIndex, remainingMs, activeMs, startedAt } = sessionTiming ?? checkpoint;
  const elapsedMs = running ? Math.max(0, now - startedAt) : 0;
  const progress = advance(workout, { exerciseIndex, remainingMs, activeMs }, elapsedMs);
  if (progress.complete) return options.finalize(snapshot, checkpoint, progress.activeMs, 'completed');

  if (hiding) {
    const confirmation = endConfirmation && 'paused';
    return { change: publishProgress(snapshot, checkpoint, progress, null, confirmation) };
  }

  switch (type) {
    case 'tick-session':
      if (progress.exerciseIndex === exerciseIndex
        && displayedSeconds(progress.remainingMs) === displayedSeconds(checkpoint.remainingMs)) {
        return { change: {} };
      }
      break;
    case 'pause-session':
      return { change: publishProgress(snapshot, checkpoint, progress, null) };
    case 'open-end-confirmation':
      return { change: publishProgress(snapshot, checkpoint, progress, null, sessionStatus) };
    case 'cancel-end-confirmation': {
      const resume = endConfirmation === 'running' && !options.isHidden();
      return { change: publishProgress(snapshot, checkpoint, progress, resume ? now : null) };
    }
    case 'finalize-session':
      return options.finalize(snapshot, checkpoint, progress.activeMs, 'ended');
    case 'skip-exercise':
      if (progress.exerciseIndex === exerciseIndex) {
        const nextIndex = exerciseIndex + 1;
        const nextExercise = workout.exercises[nextIndex];
        if (!nextExercise) {
          return options.finalize(snapshot, checkpoint, progress.activeMs, 'completed');
        }
        return {
          change: publishProgress(snapshot, checkpoint, {
            ...progress, exerciseIndex: nextIndex, remainingMs: nextExercise.durationMs,
          }, running ? now : null),
        };
      }
      break;
    default:
      break;
  }

  const nextStartedAt = running || type === 'resume-session' ? now : null;
  return { change: publishProgress(snapshot, checkpoint, progress, nextStartedAt) };
}

export function connectSessionController(store, { browserWindow, browserDocument, monotonicNow }) {
  let timer;
  let connected = true;

  function schedule() {
    browserWindow.clearTimeout(timer);
    const { snapshot, sessionStatus, sessionTiming } = store.getState();
    if (sessionStatus !== 'running' || !sessionTiming) return;

    const { remainingMs, startedAt } = sessionTiming;
    const boundary = remainingMs - (displayedSeconds(remainingMs) - 1) * SECOND_MS;
    const delay = Math.max(1, Math.ceil(boundary - (monotonicNow() - startedAt)));
    const { sessionId, exerciseIndex } = snapshot.checkpoint;
    timer = browserWindow.setTimeout(() => {
      const before = store.getState();
      store.dispatch({ type: 'tick-session', sessionId, exerciseIndex });
      if (store.getState() === before) schedule();
    }, delay);
  }

  function onVisibilityChange() {
    const { checkpoint } = store.getState().snapshot;
    if (browserDocument.hidden && checkpoint) {
      store.dispatch({ type: 'hide-session', sessionId: checkpoint.sessionId });
    }
  }

  function onWorkoutStart({ detail }) {
    if (typeof detail?.accept !== 'function') return;
    const { ok, error } = store.dispatch({ type: 'start-session', workoutId: detail.workoutId });
    if (ok) {
      detail.accept();
    } else if (error === 'invalid-checkpoint') {
      const { sessionId } = store.getState().snapshot.checkpoint;
      detail.reject?.(error, () => (connected
        ? store.dispatch({ type: 'discard-invalid-checkpoint', sessionId }) : { ok: false }));
    } else {
      detail.reject?.(error);
    }
  }

  const unsubscribe = store.subscribe(schedule);
  browserDocument.addEventListener('visibilitychange', onVisibilityChange);
  browserWindow.addEventListener('pulse:workout-start', onWorkoutStart);
  schedule();
  return () => {
    connected = false;
    unsubscribe();
    browserWindow.clearTimeout(timer);
    browserDocument.removeEventListener('visibilitychange', onVisibilityChange);
    browserWindow.removeEventListener('pulse:workout-start', onWorkoutStart);
  };
}
