import { useLayoutEffect, useRef } from 'react';
import { activeDuration } from '../../formats.js';
import { Button, Icon, Panel } from '../ui/index.jsx';

const celebrated = new WeakSet();
const confettiColors = ['exercise-ink', 'stand-ink', 'move-ink'];
const confettiAngles = Array.from({ length: 16 }, (_, index) => index * 22.5);

export default function SessionSummary({ summary }) {
  const titleRef = useRef(null);
  const burstRef = useRef(null);
  const completed = summary.outcome === 'completed';

  useLayoutEffect(() => {
    titleRef.current.focus();
    const burst = burstRef.current;
    if (burst && !celebrated.has(summary)) {
      celebrated.add(summary);
      burst.hidden = false;
    }
  }, [summary]);

  return (
    <div className="session">
      <Panel as="article" className="session-stage summary">
        {completed && (
          <div ref={burstRef} className="burst" aria-hidden="true" hidden>
            {confettiAngles.map((angle, index) => (
              <span
                key={angle}
                className={confettiColors[index % confettiColors.length]}
                style={{ '--angle': `${angle}deg`, '--distance': `calc(${5 + index % 5} * var(--space-4))` }}
              />
            ))}
          </div>
        )}
        <div className={completed ? 'metric-icon stand' : 'metric-icon'}>
          <Icon name={completed ? 'trophy' : 'timer'} />
        </div>
        <h2 ref={titleRef} tabIndex={-1}>{completed ? 'Workout complete' : 'Session ended early'}</h2>
        <div className="metric-number num">{activeDuration(summary.activeMs)}</div>
        <p className="card-body">
          {summary.activeMs > 0
            ? 'Active exercise added to your activity.'
            : 'No active exercise time was recorded.'}
        </p>
        <div className="actions session-controls">
          <Button variant="primary" onClick={() => { window.location.hash = '#/today'; }}>
            <Icon name="arrow" /><span>Back to Today</span>
          </Button>
          <Button onClick={() => { window.location.hash = '#/workouts'; }}>
            <Icon name="dumbbell" /><span>Browse workouts</span>
          </Button>
        </div>
      </Panel>
    </div>
  );
}
