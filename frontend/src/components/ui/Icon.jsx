const shapes = {
  pulse: 'M22 12h-4l-3 9L9 3l-3 9H2',
  home: 'm3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 21v-7h6v7',
  dumbbell: 'm6.5 17.5 11-11m-9 13-4-4m15-7-4-4m-12 12 4 4m9-17 4 4M2 19l3 3M19 2l3 3',
  timer: 'M10 2h4m-2 7v4l2 2m4-9 2-2',
  chart: 'M3 3v18h18M7 14l4-4 4 4 5-7',
  trophy: 'M8 21h8m-4-4v4M7 4h10v7a5 5 0 0 1-10 0V4zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4',
  moon: 'M20.9 13.3A9 9 0 0 1 10.7 3.1a9 9 0 1 0 10.2 10.2Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  close: 'm6 6 12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14m-7-7 7 7-7 7',
  flame: 'M8 14c-3-3-2-6 0-8 0 3 2 4 3 4 2-3 2-6 1-8 5 4 8 7 8 12a8 8 0 1 1-16 0c0-2 1-4 2-5',
  bolt: 'm13 2-9 12h7l-1 8 10-12h-7l1-8Z',
  stand: 'M12 7v7m-5-4 5-2 5 2m-5 4-4 7m4-7 4 7M12 4h.01',
  steps: 'M4 16c-1-2-1-5 0-8 1-2 4-2 5 0 1 3 0 6-1 8m-4 0c-1 2 0 5 2 5s3-3 2-5H4Zm12-4c-1-2-2-5-1-8 1-2 4-2 5 0 1 2 1 5 0 8m-4 0c-1 2 0 5 2 5s3-3 2-5Z',
  heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z',
  target: 'M12 12h.01',
};

export default function Icon({ name }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'timer' && <circle cx="12" cy="13" r="8" />}
      {name === 'sun' && <circle cx="12" cy="12" r="4" />}
      {name === 'target' && <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /></>}
      <path d={shapes[name]} />
    </svg>
  );
}
