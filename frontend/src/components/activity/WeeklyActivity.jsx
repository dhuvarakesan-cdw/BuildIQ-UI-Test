import { useId, useState } from 'react';
import { selectActivityRange } from '../../domain/activity.js';
import { date, formatActivityNumber, shortDate, weekday } from '../../formats.js';
import { addLocalDays } from '../../store/localDate.js';
import { Icon, Panel, Tag } from '../ui/index.jsx';

const series = { days: 7, field: 'activeCalories', label: 'Active calories', unit: 'kcal' };
const plot = { left: 49, right: 491, top: 15, bottom: 136, gridIntervals: 3, scale: 600 };

export default function WeeklyActivity({ snapshot, today }) {
  const [hovered, setHovered] = useState(null);
  const [focused, setFocused] = useState(null);
  const paintId = useId();
  const { days, field, label, unit } = series;
  const start = addLocalDays(today, 1 - days);
  const week = selectActivityRange(snapshot, start, today);
  const { left, right, top, bottom, gridIntervals, scale } = plot;
  const max = Math.max(scale, Math.ceil(Math.max(...week.map((day) => day[field])) / scale) * scale);
  const band = (right - left) / days;
  const points = week.map((day, index) => ({
    key: day.date,
    x: left + band * (index + 0.5),
    y: bottom - (day[field] / max) * (bottom - top),
    text: `${date(day.date)} · ${formatActivityNumber(day[field])} ${unit}`,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(' ');
  const tooltip = points.find(({ key }) => key === (hovered ?? focused));
  const empty = week.every((day) => day.sample === null && day.entries.length === 0);

  return (
    <section className="section">
      <div className="section-head">
        <h2>Weekly activity</h2>
        <a className="btn btn-ghost" href="#/progress"><Icon name="arrow" />View progress</a>
      </div>
      <Panel as="article" className="chart-card">
        <div className="row spread chart-top">
          <div>
            <h3 className="card-title">{label}</h3>
            <p className="card-body">{shortDate(start)}–{shortDate(today)} · {unit}</p>
          </div>
          <Tag>{days} days</Tag>
        </div>
        {empty && <p className="card-body">No activity recorded.</p>}
        <div className="chart" data-series="calories">
          <div className="chart-scroll">
            <svg viewBox="0 0 510 166" role="group" aria-label={`${label} chart`}>
              <defs>
                <linearGradient id={`${paintId}-line`} gradientUnits="userSpaceOnUse"
                  x1={left} x2={right}>
                  <stop className="plot-start" />
                  <stop className="plot-end" offset="100%" />
                </linearGradient>
                <linearGradient id={`${paintId}-area`} x2="0%" y2="100%">
                  <stop className="plot-start" stopOpacity=".34" />
                  <stop className="plot-end" offset="100%" stopOpacity=".035" />
                </linearGradient>
              </defs>
              <g aria-hidden="true">
                {Array.from({ length: gridIntervals + 1 }, (_, index) => {
                  const ratio = index / gridIntervals;
                  const y = bottom - (bottom - top) * ratio;
                  return (
                    <g key={ratio}>
                      <path className="chart-grid" d={`M${left} ${y}H${right}`} />
                      <text className="chart-label" x={left - 7} y={y + 4} textAnchor="end">
                        {formatActivityNumber(max * ratio)}
                      </text>
                    </g>
                  );
                })}
                <polygon className="chart-area" style={{ fill: `url(#${paintId}-area)` }}
                  points={`${points[0].x},${bottom} ${line} ${points.at(-1).x},${bottom}`} />
                <polyline className="chart-line" style={{ stroke: `url(#${paintId}-line)` }}
                  pathLength="1" points={line} />
              </g>
              {points.map(({ key, x, y, text }) => (
                <g key={key} className="chart-hit" tabIndex={0} role="img" aria-label={text}
                  onMouseEnter={() => setHovered(key)} onMouseLeave={() => setHovered(null)}
                  onFocus={() => setFocused(key)} onBlur={() => setFocused(null)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setHovered(null);
                      setFocused(null);
                    }
                  }}>
                  <rect x={x - band / 2 + 2} y="3" width={band - 4} height="160" />
                  <circle className="chart-point" cx={x} cy={y} r="4" />
                  <text className="chart-label" x={x} y="157" textAnchor="middle">
                    {weekday(key)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          {tooltip && <div className="tooltip" aria-hidden="true">{tooltip.text}</div>}
        </div>
      </Panel>
    </section>
  );
}
