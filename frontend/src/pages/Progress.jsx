import { useState, useSyncExternalStore } from 'react';
import ExerciseCalendar from '../components/progress/ExerciseCalendar.jsx';
import TrendChart from '../components/progress/TrendChart.jsx';
import { Icon, MetricCard, Tabs } from '../components/ui/index.jsx';
import { selectProgress } from '../domain/progress.js';
import { formatActivityNumber } from '../formats.js';
import { useAppState } from '../store/appStore.js';
import { localDateKey } from '../store/localDate.js';

const periods = [{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }];
const metrics = [
  { field: 'steps', seriesName: 'steps', title: 'Steps', unit: 'steps', best: 'Most steps',
    icon: 'steps', tone: 'info' },
  { field: 'exerciseMinutes', seriesName: 'seconds', title: 'Exercise minutes', unit: 'min',
    best: 'Most exercise', icon: 'bolt' },
  { field: 'activeCalories', seriesName: 'calories', title: 'Active calories', unit: 'kcal',
    best: 'Most active calories', icon: 'flame', tone: 'move' },
];

function getLocalDay() {
  return localDateKey(new Date());
}

function subscribeLocalDay(onChange) {
  let timer;

  function scheduleRefresh() {
    window.clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    timer = window.setTimeout(scheduleRefresh, midnight.getTime() - now.getTime());
    onChange();
  }

  scheduleRefresh();
  window.addEventListener('focus', scheduleRefresh);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('focus', scheduleRefresh);
  };
}

function TrendGrid({ series, period }) {
  const month = period === 'month';
  const charts = metrics.map(({ field, title, unit, seriesName }) => (
    <TrendChart
      key={field}
      title={title}
      unit={unit}
      seriesName={seriesName}
      values={Object.entries(series).map(([day, totals]) => [day, totals[field]])}
      month={month}
    />
  ));
  const [steps, exercise, calories] = charts;

  return <div className="progress-grid"><div className="wide">{steps}</div>{exercise}{calories}</div>;
}

export default function Progress({ store }) {
  const { snapshot } = useAppState(store);
  const [period, setPeriod] = useState('week');
  const today = useSyncExternalStore(subscribeLocalDay, getLocalDay);
  const { series, calendar, bests } = selectProgress(snapshot, today, period);

  return (
    <section data-screen="progress">
      <header className="head">
        <div>
          <p className="eyebrow">Activity history</p>
          <h1 id="page-title" tabIndex={-1}>Progress</h1>
          <p>See how your activity adds up over time.</p>
        </div>
      </header>
      <section className="section-head progress-trends" aria-labelledby="chart-period">
        <h2 id="chart-period">Activity trends</h2>
        <Tabs
          label="Chart period"
          selected={period}
          onSelect={setPeriod}
          items={periods.map(({ id, label }) => ({
            id,
            label,
            content: id === period ? <TrendGrid series={series} period={period} /> : null,
          }))}
        />
      </section>
      <section className="section">
        <ExerciseCalendar calendar={calendar} />
      </section>
      <section className="section">
        <div className="section-head">
          <h2>Personal bests</h2>
          <span className="muted">Best recorded day</span>
        </div>
        <div className="badge-grid">
          {metrics.map(({ field, best, unit, icon, tone }) => (
            <MetricCard
              key={field}
              title={best}
              value={<span>{bests[field] === null ? '—' : formatActivityNumber(bests[field])}</span>}
              unit={unit}
              icon={<Icon name={icon} />}
              iconTone={tone}
            >
              <p className="card-body">All recorded days</p>
            </MetricCard>
          ))}
        </div>
      </section>
    </section>
  );
}
