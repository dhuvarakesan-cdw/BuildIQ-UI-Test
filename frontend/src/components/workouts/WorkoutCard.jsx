import { Button, Icon, Panel } from '../ui/index.jsx';
import { durationMinutes } from '../../formats.js';

export function WorkoutArtwork() {
  return (
    <svg className="art" viewBox="0 0 340 160" preserveAspectRatio="xMidYMid slice"
      aria-hidden="true">
      <circle cx="257" cy="72" r="66" fill="currentColor" opacity=".12" />
      <circle className="art-path" cx="257" cy="72" r="51" opacity=".54" />
      <circle className="art-path" cx="257" cy="72" r="35" opacity=".5" />
      <circle cx="257" cy="72" r="17" fill="currentColor" opacity=".78" />
      <path className="art-path" opacity=".6" strokeWidth="1.4"
        d="M105 160c51-13 66-44 109-58 43-13 83 7 126-16
           M126 160c45-7 76-37 109-49 39-13 72 1 105-10
           M159 160c42-13 57-26 93-38 33-11 67 0 88-5" />
      <path className="art-path" d="M187 32v16m-8-8h16m107 74v20m-10-10h20" opacity=".8" />
      <circle cx="306" cy="29" r="3" fill="currentColor" />
    </svg>
  );
}

function WorkoutIllustration({ artwork, type }) {
  return (
    <figure data-art={artwork} aria-hidden="true">
      <WorkoutArtwork />
      {type === 'Mobility' && (
        <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="4" r="2" />
          <path d="M5 8l7 2 7-2m-7 2v5m0 0-4 6m4-6 4 6" />
        </svg>
      )}
      {type !== 'Mobility' && <Icon name={type === 'Cardio' ? 'pulse' : 'dumbbell'} />}
    </figure>
  );
}

export default function WorkoutCard({ workout, index, onViewDetails }) {
  const { id, name, type, difficulty, description, durationMs, artwork } = workout;
  const titleId = `workout-title-${id}`;

  return (
    <Panel as="article" className="workout" style={{ '--delay': `${Math.min(index, 5) * 35}ms` }}>
      <WorkoutIllustration artwork={artwork} type={type} />
      <span className="card-kicker">{type}</span>
      <h3 id={titleId} className="card-title">{name}</h3>
      <p className="card-body">{description}</p>
      <div className="card-meta">{durationMinutes(durationMs)} · {difficulty}</div>
      <Button
        aria-describedby={titleId}
        aria-haspopup={onViewDetails ? 'dialog' : undefined}
        disabled={!onViewDetails}
        onClick={(event) => onViewDetails?.(event, id)}
      >
        <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14m-7-7 7 7-7 7" />
        </svg>
        <span>View details</span>
      </Button>
    </Panel>
  );
}
