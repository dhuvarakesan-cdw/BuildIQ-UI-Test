import { useId, useState } from 'react';
import { date, dateRange, dayWindow, formatActivityNumber, shortDate, weekday } from '../../formats.js';
import { Panel, Tag } from '../ui/index.jsx';

const plotTop = 15;
const baseline = 136;
const plotStart = 58;

function axisStep(values) {
  const target = Math.max(1, ...values.map(([, value]) => (value ?? 0) / 3));
  const magnitude = 10 ** Math.floor(Math.log10(target));
  return [1, 2, 5, 10].find((factor) => factor * magnitude >= target) * magnitude;
}

function lineSegments(points) {
  const segments = [];
  let current = [];
  points.forEach((point) => {
    if (point.value === null) {
      current = [];
    } else {
      if (current.length === 0) segments.push(current);
      current.push(point);
    }
  });
  return segments;
}

function pointDetail({ day, value }, unit) {
  const reading = value === null ? '—' : formatActivityNumber(value);
  return `${date(day)} · ${reading} ${unit}`;
}

export default function TrendChart({ title, unit, seriesName, values, month }) {
  const gradientId = useId();
  const [hovered, setHovered] = useState(null);
  const [focused, setFocused] = useState(null);
  const [selected, setSelected] = useState(null);
  const inspected = hovered ?? focused ?? selected;
  const line = seriesName === 'steps';
  const width = month ? 890 : 510;
  const plotEnd = width - 19;
  const column = (plotEnd - plotStart) / values.length;
  const step = axisStep(values);
  const heightFor = (value) => (value / (3 * step)) * (baseline - plotTop);
  const points = values.map(([day, value], index) => ({
    day,
    value,
    center: plotStart + (index + 0.5) * column,
    top: baseline - heightFor(value ?? 0),
  }));
  const first = points[0].day;
  const last = points.at(-1).day;
  const tooltip = points.find(({ day }) => day === inspected);
  const gradient = `url(#${gradientId})`;

  function togglePoint(day) {
    setSelected((previous) => (previous === day ? null : day));
  }

  function handlePointKey(event, day) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      togglePoint(day);
    }
    if (event.key === 'Escape') {
      setHovered(null);
      setFocused(null);
      setSelected(null);
    }
  }

  return (
    <Panel as="article" className="chart-card">
      <div className="row spread chart-top">
        <div>
          <h3 className="card-title">{title}</h3>
          <p className="card-body">{dateRange(first, last)} · {unit}</p>
        </div>
        <Tag>{dayWindow(values.length)}</Tag>
      </div>
      <div className="chart" data-series={seriesName}>
        <div className={month ? 'chart-scroll month' : 'chart-scroll'}>
          <svg viewBox={`0 0 ${width} 166`} role="group" aria-label={`${title} chart`}>
            <g aria-hidden="true">
              <defs>
                <linearGradient id={gradientId} x2={line ? '100%' : '0%'} y2={line ? '0%' : '100%'}>
                  <stop className="plot-start" />
                  <stop className="plot-end" offset="100%" />
                </linearGradient>
                {line && (
                  <linearGradient id={`${gradientId}-area`} x2="0%" y2="100%">
                    <stop className="plot-start" stopOpacity=".34" />
                    <stop className="plot-end" offset="100%" stopOpacity=".035" />
                  </linearGradient>
                )}
              </defs>
              {[0, step, 2 * step, 3 * step].map((value) => {
                const top = baseline - heightFor(value);
                return (
                  <g key={value}>
                    <path className="chart-grid" d={`M${plotStart} ${top}H${plotEnd}`} />
                    <text className="chart-label" x={plotStart - 7} y={top + 4} textAnchor="end">
                      {formatActivityNumber(value)}
                    </text>
                  </g>
                );
              })}
              {line && lineSegments(points).filter((segment) => segment.length > 1).map((segment) => {
                const coordinates = segment.map(({ center, top }) => `${center},${top}`).join(' ');
                const start = segment[0];
                const end = segment.at(-1);
                const area = `${start.center},${baseline} ${coordinates} ${end.center},${baseline}`;
                return (
                  <g key={start.day}>
                    <polygon className="chart-area" style={{ fill: `url(#${gradientId}-area)` }}
                      points={area} />
                    <polyline className="chart-line" style={{ stroke: gradient }}
                      pathLength="1" points={coordinates} />
                  </g>
                );
              })}
              {points.filter(({ value }) => value !== null).map(({ day, value, center, top }) => (
                line || value === 0
                  ? <circle key={day} className="chart-point" cx={center} cy={top} r="3" />
                  : <rect key={day} className="chart-bars" x={center - column * 0.27} y={top}
                      width={column * 0.54} height={baseline - top} rx="4" style={{ fill: gradient }} />
              ))}
              {points.map(({ day, center }, index) => (
                (!month || index % 5 === 0 || day === last) && (
                  <text key={day} className="chart-label" x={center} y="157" textAnchor="middle">
                    {month ? shortDate(day) : weekday(day)}
                  </text>
                )
              ))}
            </g>
            {points.map((point) => (
              <g
                key={point.day}
                className="chart-hit"
                role="button"
                tabIndex={0}
                aria-label={pointDetail(point, unit)}
                aria-pressed={point.day === selected}
                onPointerEnter={() => setHovered(point.day)}
                onPointerLeave={() => setHovered(null)}
                onFocus={() => setFocused(point.day)}
                onBlur={() => setFocused(null)}
                onClick={() => togglePoint(point.day)}
                onKeyDown={(event) => handlePointKey(event, point.day)}
              >
                <rect x={point.center - column / 2} y={plotTop} width={column}
                  height={baseline - plotTop} rx="2" />
              </g>
            ))}
          </svg>
        </div>
        {tooltip && <div className="tooltip" aria-hidden="true">{pointDetail(tooltip, unit)}</div>}
      </div>
    </Panel>
  );
}
