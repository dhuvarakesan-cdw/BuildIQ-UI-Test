import BadgeCard from '../components/achievements/BadgeCard.jsx';
import { Icon, Panel } from '../components/ui/index.jsx';
import { MINUTE_MS } from '../content/activityRules.js';
import { badgeCatalog } from '../content/badges.js';
import { selectNextBadge } from '../domain/achievements.js';
import { formatActivityNumber } from '../formats.js';

function NextBadge({ progress }) {
  if (!progress) {
    const hasEarnableBadges = badgeCatalog.some(({ rule, sample }) => rule && !sample);
    return (
      <Panel as="article" className="badge-progress-card">
        <span className="card-kicker">Next badge</span>
        <h2 className="card-title">
          {hasEarnableBadges ? 'All badges earned' : 'No badges to earn yet'}
        </h2>
        <p className="card-body">There’s no remaining badge target.</p>
      </Panel>
    );
  }

  const { badge: { title }, value, threshold, unit } = progress;
  const isExercise = unit === 'milliseconds';
  const current = isExercise ? Math.floor((value / MINUTE_MS) * 100) / 100 : value;
  const target = isExercise ? threshold / MINUTE_MS : threshold;
  const unitLabel = isExercise ? 'min of your own exercise' : unit;
  const progressText = `${formatActivityNumber(current)} / ${formatActivityNumber(target)} ${unitLabel}`;

  return (
    <Panel as="article" className="badge-progress-card">
      <div className="row spread">
        <div>
          <span className="card-kicker">Next badge</span>
          <h2 className="card-title">{title}</h2>
        </div>
        <div className="metric-icon"><Icon name="trophy" /></div>
      </div>
      <progress className="badge-progress" aria-label={`Progress toward ${title}`}
        aria-valuetext={progressText} value={value} max={threshold} />
      <p className="card-body">{progressText}</p>
      <p className="card-body">Sample activity does not count toward new badges.</p>
    </Panel>
  );
}

export default function Achievements({ snapshot }) {
  const earnedIds = new Set(snapshot.earnedBadgeIds);
  const earnedCount = badgeCatalog.filter(({ id, sample }) => !sample && earnedIds.has(id)).length;
  const sampleCount = badgeCatalog.filter(({ sample }) => sample).length;

  return (
    <section data-screen="achievements">
      <header className="head">
        <div>
          <p className="eyebrow">Milestones</p>
          <h1 id="page-title" tabIndex={-1}>Achievements</h1>
          <p>See what you’ve earned and what’s within reach.</p>
        </div>
      </header>
      <NextBadge progress={selectNextBadge(snapshot)} />
      <section className="section">
        <div className="section-head">
          <h2>Badge wall</h2>
          <span className="muted">{earnedCount} earned · {sampleCount} sample</span>
        </div>
        <div className="badge-grid">
          {badgeCatalog.map((badge) => (
            <BadgeCard key={badge.id} badge={badge} earned={earnedIds.has(badge.id)} />
          ))}
        </div>
      </section>
    </section>
  );
}
