import { useState } from 'react';
import { date, dayOfMonth, dayWindow, formatActivityNumber } from '../../formats.js';
import { Panel, Tag } from '../ui/index.jsx';

const heatThresholds = [20, 30, 40];

function heatLevel(minutes) {
  if (!minutes) return 0;
  return 1 + heatThresholds.filter((threshold) => minutes >= threshold).length;
}

function dayDetail(day, minutes) {
  return `${date(day)} · ${formatActivityNumber(minutes ?? 0)} min`;
}

export default function ExerciseCalendar({ calendar }) {
  const days = Object.keys(calendar);
  const [selected, setSelected] = useState(null);
  const [focused, setFocused] = useState(null);
  const [hovered, setHovered] = useState(null);
  const selectedDay = Object.hasOwn(calendar, selected) ? selected : days.at(-1);
  const preview = hovered ?? focused;
  const detailDay = Object.hasOwn(calendar, preview) ? preview : selectedDay;

  return (
    <Panel as="article" className="chart-card exercise-calendar">
      <div className="row spread">
        <h3 className="card-title">Exercise calendar</h3>
        <Tag>{dayWindow(days.length, true)}</Tag>
      </div>
      <p className="card-body">Select a day to view its recorded exercise.</p>
      <div className="heat-grid">
        {days.map((day) => {
          const detail = dayDetail(day, calendar[day]);

          return (
            <button
              key={day}
              className="heat-day"
              type="button"
              data-heat={day}
              data-level={heatLevel(calendar[day])}
              aria-label={detail}
              aria-pressed={day === selectedDay}
              onPointerEnter={() => setHovered(day)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setFocused(day)}
              onBlur={() => setFocused(null)}
              onClick={() => setSelected(day)}
            >
              {dayOfMonth(day)}
            </button>
          );
        })}
      </div>
      <p className="heat-detail muted" role="status">{dayDetail(detailDay, calendar[detailDay])}</p>
    </Panel>
  );
}
