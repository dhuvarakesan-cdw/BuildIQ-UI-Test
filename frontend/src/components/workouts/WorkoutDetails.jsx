import { useState } from 'react';
import { durationMinutes, durationMinutesSeconds } from '../../formats.js';
import { Button, Dialog, Error as ErrorMessage, Icon, Tag } from '../ui/index.jsx';

export const WORKOUT_START_EVENT = 'pulse:workout-start';

const startErrors = {
  'invalid-checkpoint': 'The saved session no longer matches the workout catalog. Discard it to start a workout.',
  'page-hidden': 'Return to this page before starting a workout.',
};

function requestWorkoutStart(workoutId) {
  let accepted = false;
  let rejection;
  window.dispatchEvent(new CustomEvent(WORKOUT_START_EVENT, {
    detail: {
      workoutId,
      accept: () => { accepted = true; },
      reject: (error, discard) => { rejection = { error, discard }; },
    },
  }));
  return rejection ?? accepted;
}

export default function WorkoutDetails({
  open, workout, onClose, returnFocusRef, onStart = requestWorkoutStart,
}) {
  const [failure, setFailure] = useState(null);
  if (!workout) return null;

  const { id, type, name, description, durationMs, intensity, difficulty, exercises } = workout;

  function handleClose() {
    setFailure(null);
    onClose();
  }

  function handleStart() {
    const result = onStart(id);
    if (result === true) {
      handleClose();
      window.location.hash = '#/live-session';
      return;
    }
    setFailure(result || { error: 'not-accepted' });
  }

  function discardCheckpoint() {
    const { ok } = failure.discard();
    setFailure(ok ? null : { error: 'retry-start' });
  }

  return (
    <Dialog
      open={open}
      title="Workout Details"
      onClose={handleClose}
      returnFocusRef={returnFocusRef}
      dismissLabel="Close"
      primaryAction={{
        label: (
          <>
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m7 4 14 8-14 8V4Z" />
            </svg>
            <span>Start</span>
          </>
        ),
        onClick: handleStart,
      }}
    >
      <div>
        <p className="card-kicker">{type}</p>
        <h3>{name}</h3>
        <p className="dialog-body">{description}</p>
      </div>
      <div className="row spread">
        <Tag tone="accent"><Icon name="timer" />{durationMinutes(durationMs)}</Tag>
        <Tag tone="info">{intensity} intensity</Tag>
        <Tag>{difficulty}</Tag>
      </div>
      <h4>Exercises</h4>
      <ol className="exercise-list">
        {exercises.map((exercise) => (
          <li key={exercise.id}>
            <div>
              <span>{exercise.name}</span>
              <span className="muted num">{durationMinutesSeconds(exercise.durationMs)}</span>
            </div>
          </li>
        ))}
      </ol>
      {failure && (
        <ErrorMessage>
          {startErrors[failure.error] ?? 'The workout could not start. Please try again.'}
        </ErrorMessage>
      )}
      {failure?.discard && <Button onClick={discardCheckpoint}>Discard unusable session</Button>}
    </Dialog>
  );
}
