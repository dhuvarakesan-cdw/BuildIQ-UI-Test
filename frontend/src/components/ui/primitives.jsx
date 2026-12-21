function classes(...names) {
  return names.filter(Boolean).join(' ');
}

export function Button({ variant = 'secondary', className, type = 'button', ...props }) {
  const style = variant === 'icon' ? 'btn-secondary btn-icon' : `btn-${variant}`;
  return <button type={type} className={classes('btn', style, className)} {...props} />;
}

export function Tag({ tone = 'neutral', className, ...props }) {
  return <span className={classes('tag', `tag-${tone}`, className)} {...props} />;
}

export function Table({ label, className, children, ...props }) {
  return (
    <div className="table-wrap" role={label ? 'region' : undefined} aria-label={label}
      tabIndex={label ? 0 : undefined}>
      <table className={classes('table', className)} {...props}>{children}</table>
    </div>
  );
}

export function Panel({ as: Element = 'section', className, ...props }) {
  return <Element className={classes('card', className)} {...props} />;
}

export function Filters({ className, ...props }) {
  return <div className={classes('filters', className)} {...props} />;
}

export function MetricCard({
  title, value, unit, icon, iconTone, children, className, ...props
}) {
  return (
    <Panel as="article" className={classes('metric-card', className)} {...props}>
      {icon && <div className={classes('metric-icon', iconTone)}>{icon}</div>}
      <h3 className="metric-title">{title}</h3>
      <div className="metric-number num">{value}{unit && <> <small>{unit}</small></>}</div>
      {children}
    </Panel>
  );
}

export function Notice({ className, ...props }) {
  return <p role="status" className={classes('notice', className)} {...props} />;
}

export function Error({ className, ...props }) {
  return <p role="alert" className={classes('error', className)} {...props} />;
}

export function Empty({ title, description, icon, children, className, ...props }) {
  return (
    <Panel className={classes('empty', className)} {...props}>
      {icon && <div className="metric-icon">{icon}</div>}
      <h2 className="card-title">{title}</h2>
      {description && <p className="card-body">{description}</p>}
      {children}
    </Panel>
  );
}
