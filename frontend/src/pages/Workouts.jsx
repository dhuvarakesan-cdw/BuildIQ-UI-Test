import { useRef, useState } from 'react';
import { Button, Empty, Filters, Icon } from '../components/ui/index.jsx';
import WorkoutCard from '../components/workouts/WorkoutCard.jsx';
import WorkoutDetails from '../components/workouts/WorkoutDetails.jsx';
import { getWorkoutById, searchWorkouts } from '../content/workouts.js';

const types = ['All', 'Cardio', 'Strength', 'Mobility'];
const difficulties = ['Beginner', 'Intermediate'];
const defaults = { query: '', type: 'All', difficulty: 'All' };

function FilterChips({ label, options, selected, onSelect }) {
  return (
    <fieldset className="criteria">
      <legend>{label}</legend>
      <div className="chips">
        {options.map((option) => (
          <Button
            key={option}
            className="chip"
            aria-pressed={selected === option}
            onClick={() => onSelect(option)}
          >
            {option}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

export default function Workouts({ Details = WorkoutDetails }) {
  const searchRef = useRef(null);
  const detailsTriggerRef = useRef(null);
  const [criteria, setCriteria] = useState(defaults);
  const [workoutId, setWorkoutId] = useState(null);
  const { query, type, difficulty } = criteria;
  const workouts = searchWorkouts(criteria);
  const selectedWorkout = getWorkoutById(workoutId);
  const placementKey = JSON.stringify(workouts.map(({ id }) => id));

  function clearCriteria() {
    setCriteria(defaults);
    searchRef.current.focus();
  }

  function changeQuery(event) {
    const { value } = event.target;
    setCriteria((previous) => ({ ...previous, query: value }));
  }

  function openDetails(event, id) {
    detailsTriggerRef.current = event.currentTarget;
    setWorkoutId(id);
  }

  return (
    <section data-screen="workouts">
      <header className="head">
        <div>
          <p className="eyebrow">Workout gallery</p>
          <h1 id="page-title" tabIndex={-1}>Workouts</h1>
          <p>Find a guided session that fits your routine.</p>
        </div>
      </header>
      <Filters>
        <div className="field">
          <label htmlFor="search">Search workouts</label>
          <input
            id="search"
            ref={searchRef}
            className="input"
            type="search"
            placeholder="Search by name or type"
            value={query}
            onChange={changeQuery}
          />
        </div>
        <FilterChips
          label="Workout type"
          options={types}
          selected={type}
          onSelect={(option) => setCriteria((previous) => ({ ...previous, type: option }))}
        />
        <FilterChips
          label="Difficulty"
          options={difficulties}
          selected={difficulty}
          onSelect={(option) => setCriteria((previous) => ({
            ...previous, difficulty: option === previous.difficulty ? defaults.difficulty : option,
          }))}
        />
      </Filters>
      <section className="section" aria-labelledby="explore-workouts">
        <div className="section-head">
          <h2 id="explore-workouts">Explore workouts</h2>
          <span id="workout-count" className="muted" role="status">
            {workouts.length} {workouts.length === 1 ? 'workout' : 'workouts'}
          </span>
        </div>
        <div id="workout-results" className="gallery" key={placementKey}>
          {workouts.map((workout, index) => (
            <WorkoutCard
              key={workout.id}
              workout={workout}
              index={index}
              onViewDetails={Details ? openDetails : undefined}
            />
          ))}
          {workouts.length === 0 && (
            <Empty
              title="No workouts found"
              description="Try a different search or clear your filters to see all workouts."
              icon={<Icon name="dumbbell" />}
            >
              <Button onClick={clearCriteria}>Clear filters</Button>
            </Empty>
          )}
        </div>
      </section>
      {Details && selectedWorkout && (
        <Details
          open
          workout={selectedWorkout}
          onClose={() => setWorkoutId(null)}
          returnFocusRef={detailsTriggerRef}
        />
      )}
    </section>
  );
}
