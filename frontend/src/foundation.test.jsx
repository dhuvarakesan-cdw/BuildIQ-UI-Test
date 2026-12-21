import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { StrictMode, act, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import {
  Button, Dialog, Empty, Error, Filters, Icon, MetricCard, Notice, Table, Tabs, Tag,
} from './components/ui/index.jsx';
import { date, dateTime, period } from './formats.js';

let container;
let root;
const dialogPrototype = HTMLDialogElement.prototype;
const needsDialogShim = typeof dialogPrototype.showModal !== 'function';

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  window.history.replaceState(null, '', '/');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);

  if (needsDialogShim) {
    dialogPrototype.showModal = function showModal() { this.open = true; };
    dialogPrototype.close = function close() { this.open = false; };
  }
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  if (needsDialogShim) {
    delete dialogPrototype.showModal;
    delete dialogPrototype.close;
  }
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function render(element) {
  await act(() => root.render(<StrictMode>{element}</StrictMode>));
}

async function click(element) {
  await act(() => element.click());
}

async function keyDown(element, key, options) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
  await act(() => { element.dispatchEvent(event); });
  return event;
}

function FilterFixture() {
  const [selected, setSelected] = useState(false);
  return (
    <button type="button" aria-pressed={selected} onClick={() => setSelected(!selected)}>
      Filter fixture
    </button>
  );
}

/** FEAT-000 / TASK-002 / AC-002: Navigation and view selection survive a theme switch. */
test('renders Activity links in order and preserves the current route and view state', async () => {
  await render(<App views={{ workouts: FilterFixture }} />);

  const nav = container.querySelector('nav[aria-label="Activity"]');
  const links = Array.from(nav.querySelectorAll('a'));
  expect(links.map((link) => link.textContent)).toEqual([
    'Today', 'Workouts', 'Live Session', 'Progress', 'Achievements',
  ]);
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '#/today', '#/workouts', '#/live-session', '#/progress', '#/achievements',
  ]);
  expect(nav.querySelector('[aria-current="page"]')).toBe(links[0]);

  await act(() => {
    window.history.replaceState(null, '', links[1].href);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  const filter = container.querySelector('main button');
  await click(filter);
  const toggle = container.querySelector('button[aria-label="Dark theme"]');
  await click(toggle);

  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(document.documentElement.style.colorScheme).toBe('dark');
  expect(window.location.hash).toBe('#/workouts');
  expect(nav.querySelector('[aria-current="page"]')).toBe(links[1]);
  expect(container.querySelector('main button').getAttribute('aria-pressed')).toBe('true');
});

function DialogFixture({ dismissLabel, onPrimary, afterDismiss }) {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const destinationRef = useRef(null);
  const showTrigger = !dismissed || !afterDismiss || afterDismiss === 'disabled-trigger';

  function dismiss() {
    setOpen(false);
    setDismissed(true);
  }

  return (
    <main tabIndex={-1}>
      {showTrigger && (
        <button type="button" disabled={dismissed && afterDismiss === 'disabled-trigger'}
          onClick={() => setOpen(true)}>
          Open fixture
        </button>
      )}
      {dismissed && afterDismiss === 'destination' && (
        <h2 ref={destinationRef} tabIndex={-1}>Next heading</h2>
      )}
      <Dialog
        open={open}
        title="Fixture title"
        dismissLabel={dismissLabel}
        primaryAction={{ label: 'Primary fixture', onClick: onPrimary }}
        onClose={dismiss}
        returnFocusRef={destinationRef}
      />
    </main>
  );
}

/** FEAT-000 / TASK-002 / AC-003: Ordered actions and dismissal do not invoke the primary action. */
test.each([
  [undefined, 'Cancel', 'footer'],
  ['Close', 'Close', 'header'],
  [undefined, 'Cancel', 'escape'],
])('supports dismiss label %s with %s before the primary (%s dismissal)', async (
  dismissLabel,
  expectedLabel,
  dismissal,
) => {
  const onPrimary = jest.fn();
  await render(<DialogFixture dismissLabel={dismissLabel} onPrimary={onPrimary} />);
  const trigger = container.querySelector('button');
  trigger.focus();
  await click(trigger);

  const dialog = container.querySelector('dialog[open]');
  const title = document.getElementById(dialog.getAttribute('aria-labelledby'));
  expect(title.textContent).toBe('Fixture title');
  expect(document.activeElement).toBe(title);
  const actions = Array.from(dialog.querySelectorAll('footer button'));
  expect(actions.map((action) => action.textContent)).toEqual([expectedLabel, 'Primary fixture']);

  if (dismissal === 'escape') {
    await act(() => { dialog.dispatchEvent(new Event('cancel', { cancelable: true })); });
  } else {
    const close = dialog.querySelector('button[aria-label="Close dialog"]');
    await click(dismissal === 'header' ? close : actions[0]);
  }

  expect(container.querySelector('dialog')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(onPrimary).not.toHaveBeenCalled();
});

test.each([
  ['destination', 'main > h2'],
  ['removed-trigger', 'main'],
  ['disabled-trigger', 'main'],
])('restores focus after dismissal when there is a %s', async (afterDismiss, target) => {
  await render(<DialogFixture afterDismiss={afterDismiss} />);
  const trigger = container.querySelector('button');
  trigger.focus();
  await click(trigger);
  await click(container.querySelector('dialog footer button'));

  expect(document.activeElement).toBe(container.querySelector(target));
});

test('wraps tab focus at both ends of the dialog', async () => {
  await render(<DialogFixture />);
  await click(container.querySelector('button'));
  const dialog = container.querySelector('dialog');
  const buttons = Array.from(dialog.querySelectorAll('button'));
  const [first] = buttons;
  const last = buttons.at(-1);
  const rects = jest.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}]);

  try {
    expect((await keyDown(dialog.querySelector('h2'), 'Tab', { shiftKey: true })).defaultPrevented)
      .toBe(true);
    expect(document.activeElement).toBe(last);
    expect((await keyDown(last, 'Tab')).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(first);
    expect((await keyDown(first, 'Tab')).defaultPrevented).toBe(false);
    expect((await keyDown(first, 'ArrowRight')).defaultPrevented).toBe(false);
  } finally {
    rects.mockRestore();
  }
});

test('formats bare calendar dates, UTC timestamps, and quarter periods', () => {
  expect(date('2026-01-04')).toBe('Jan 4, 2026');
  expect(date('2027-01-04')).toBe('Jan 4, 2027');
  expect(dateTime(1799055000000)).toBe('Jan 4, 2027, 9:30 AM UTC');
  expect(period([2027, 1])).toBe('Q1 2027');
});

function TabsFixture() {
  const [selected, setSelected] = useState('week');
  return (
    <Tabs
      label="Chart period"
      selected={selected}
      onSelect={setSelected}
      items={[
        { id: 'week', label: 'Week', content: 'Weekly activity' },
        { id: 'month', label: 'Month', content: 'Monthly activity' },
      ]}
    />
  );
}

test('keeps tab selection, focus, and panels in sync with keyboard and pointer input', async () => {
  await render(<TabsFixture />);
  const [week, month] = container.querySelectorAll('[role="tab"]');
  const weekPanel = document.getElementById(week.getAttribute('aria-controls'));
  const monthPanel = document.getElementById(month.getAttribute('aria-controls'));
  week.focus();
  expect(weekPanel.hidden).toBe(false);

  const transitions = [
    [week, 'ArrowLeft', month], [month, 'ArrowRight', week], [week, 'ArrowRight', month],
    [month, 'ArrowLeft', week], [week, 'End', month], [month, 'Home', week],
  ];
  for (const [from, key, to] of transitions) {
    expect((await keyDown(from, key)).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(to);
    expect(to.getAttribute('aria-selected')).toBe('true');
    expect(to.tabIndex).toBe(0);
    expect(from.tabIndex).toBe(-1);
    expect(weekPanel.hidden).toBe(to !== week);
    expect(monthPanel.hidden).toBe(to !== month);
  }

  expect((await keyDown(week, 'Tab')).defaultPrevented).toBe(false);
  await click(month);
  expect(monthPanel.hidden).toBe(false);
  expect(monthPanel.getAttribute('aria-labelledby')).toBe(month.id);
});

test('renders prototype classes, accessible states, and optional primitive content', async () => {
  await render(
    <>
      <Filters><Button variant="ghost">Filter</Button><Tag tone="info">Today</Tag></Filters>
      <Table label="Activity totals">
        <thead><tr><th>Steps</th></tr></thead>
        <tbody><tr><td>120</td></tr></tbody>
      </Table>
      <Table><caption>History</caption></Table>
      <MetricCard title="Steps" value="120" unit="steps" icon={<Icon name="chart" />}
        iconTone="info">
        <p>Recorded today</p>
      </MetricCard>
      <MetricCard title="Exercise" value="0" />
      <Notice>Saved</Notice>
      <Error>Check the duration</Error>
      <Empty title="No workout" description="Choose a workout." icon={<Icon name="timer" />}>
        <Button variant="primary">Browse workouts</Button>
      </Empty>
      <Empty title="No records" />
    </>,
  );

  expect(container.querySelector('.filters .btn-ghost').textContent).toBe('Filter');
  expect(container.querySelector('.filters .tag-info').textContent).toBe('Today');
  const [labeled, unlabeled] = container.querySelectorAll('.table-wrap');
  expect(labeled.getAttribute('aria-label')).toBe('Activity totals');
  expect(labeled.getAttribute('role')).toBe('region');
  expect(labeled.tabIndex).toBe(0);
  expect(labeled.querySelector('.table thead th').textContent).toBe('Steps');
  expect(unlabeled.hasAttribute('role')).toBe(false);
  expect(unlabeled.hasAttribute('tabindex')).toBe(false);

  const [steps, exercise] = container.querySelectorAll('article.card.metric-card');
  expect(steps.querySelector('.metric-icon.info > svg')).not.toBeNull();
  expect(steps.querySelector('.metric-number small').textContent).toBe('steps');
  expect(exercise.querySelector('.metric-number').textContent).toBe('0');
  expect(exercise.querySelector('.metric-icon, small')).toBeNull();
  expect(container.querySelector('.notice[role="status"]').textContent).toBe('Saved');
  expect(container.querySelector('.error[role="alert"]').textContent).toBe('Check the duration');

  const [workouts, records] = container.querySelectorAll('.card.empty');
  expect(workouts.querySelector('.metric-icon > svg')).not.toBeNull();
  expect(workouts.querySelector('.card-body').textContent).toBe('Choose a workout.');
  expect(workouts.querySelector('.btn-primary').textContent).toBe('Browse workouts');
  expect(records.querySelector('.metric-icon, .card-body')).toBeNull();
});
