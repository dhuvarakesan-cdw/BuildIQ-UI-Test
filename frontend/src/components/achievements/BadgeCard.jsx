import { useId, useState } from 'react';
import { Icon, Panel, Tag } from '../ui/index.jsx';

function LockIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 1 1 8 0v4" />
    </svg>
  );
}

export default function BadgeCard({ badge, earned }) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const { id, title, art, sample, details } = badge;
  const locked = !sample && !earned;
  let status = 'Locked';
  let tone = 'neutral';
  if (sample) {
    status = 'Sample unlocked';
    tone = 'info';
  } else if (earned) {
    status = 'Earned';
    tone = 'success';
  }

  function toggleDetails({ currentTarget }) {
    setExpanded((previous) => !previous);
    if (window.matchMedia?.('(prefers-reduced-motion: no-preference)')?.matches) {
      currentTarget.animate?.([
        { transform: 'perspective(700px) rotateY(-82deg)', opacity: 0.45 },
        { transform: 'perspective(700px) rotateY(0deg)', opacity: 1 },
      ], { duration: 330, easing: 'ease' });
    }
  }

  return (
    <Panel as="button" type="button" className="badge-card" data-badge={id}
      aria-expanded={expanded} aria-controls={detailsId} onClick={toggleDetails}>
      <span className="metric-icon"><Icon name={art} /></span>
      <span className="card-title">{title}</span>
      <Tag tone={tone}>{locked && <LockIcon />}{status}</Tag>
      <span id={detailsId} className="card-body" hidden={!expanded}>{details}</span>
      <span className="card-body">{expanded ? 'Hide badge details' : 'View badge details'}</span>
    </Panel>
  );
}
