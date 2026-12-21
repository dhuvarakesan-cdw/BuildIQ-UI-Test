import { useId, useState } from 'react';
import { MINUTE_MS } from '../../content/activityRules.js';
import { selectRingRatios } from '../../domain/activity.js';
import { formatActivityNumber } from '../../formats.js';
import { Button, Icon, Panel, Tag } from '../ui/index.jsx';

const rings = [
  { key: 'move', label: 'Move', field: 'activeCalories', unit: 'kcal', icon: 'flame', radius: 96 },
  { key: 'exercise', label: 'Exercise', field: 'exerciseMs', unit: 'min', icon: 'bolt', radius: 75 },
  { key: 'stand', label: 'Stand', field: 'standHours', unit: 'hr', icon: 'stand', radius: 54 },
];

export default function ActivityRings({ day, targets, onEdit }) {
  const gradientId = useId();
  const ratios = selectRingRatios(day, targets);
  const [initial] = useState({ date: day.date, ratios });
  const available = Object.values(ratios).filter((ratio) => ratio !== null);
  const met = available.filter((ratio) => ratio >= 1).length;

  return (
    <Panel as="article" className="daily">
      <div className="section-head">
        <h2>Activity rings</h2>
        <Tag tone="accent"><Icon name="target" />Daily goals</Tag>
      </div>
      <div className="daily-layout">
        <svg className="rings" viewBox="0 0 220 220" aria-hidden="true">
          <defs>
            {rings.map(({ key }) => (
              <linearGradient key={key} id={`${gradientId}-${key}`} x1="10%" y1="0%"
                x2="90%" y2="100%">
                <stop className={`ring-start ${key}-ink`} />
                <stop className={`ring-end ${key}-ink`} offset="100%" />
              </linearGradient>
            ))}
          </defs>
          {rings.map(({ key, radius }) => (
            <g key={key}>
              <circle className="ring ring-track" cx="110" cy="110" r={radius} strokeWidth="15" />
              {ratios[key] > 0 && (
                <circle className={`ring ring-fill ${key}-ink`} cx="110" cy="110" r={radius}
                  pathLength="100" stroke={`url(#${gradientId}-${key})`} strokeWidth="15"
                  style={{
                    '--ring-val': Math.min(ratios[key] * 100, 100),
                    animationName: day.date === initial.date && ratios[key] === initial.ratios[key]
                      ? undefined : 'none',
                  }} />
              )}
            </g>
          ))}
          <text className="ring-num" x="110" y="111" textAnchor="middle">{met}/{available.length}</text>
          <text className="ring-cap" x="110" y="128" textAnchor="middle">GOALS MET</text>
        </svg>
        <span className="assistive">{met} of {available.length} available goals met</span>
        <dl className="legend">
          {rings.map(({ key, label, field, unit, icon }) => {
            const value = key === 'exercise' ? day[field] / MINUTE_MS : day[field];
            return (
              <div key={key}>
                <span className={`${key}-ink`}><Icon name={icon} /></span>
                <dt>{label}</dt>
                <dd className="num">
                  {value === null ? 'Unavailable' : formatActivityNumber(value)}{' '}
                  <small>/ {formatActivityNumber(targets[key])} {unit}</small>
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <div className="daily-foot">
        <Button variant="ghost" onClick={onEdit}>Edit daily goals</Button>
      </div>
    </Panel>
  );
}
