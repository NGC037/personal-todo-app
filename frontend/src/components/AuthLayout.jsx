export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <section className="auth-page">
      <div className="auth-split">
        <aside className="auth-showcase" aria-label="Application highlights">
          <div className="auth-showcase-badge">Personal Workspace</div>
          <h2 className="auth-showcase-title">
            Stay organized and focused every day.
          </h2>
          <p className="auth-showcase-text">
            A calm, private task workspace built to keep your priorities clear and
            deadlines on track.
          </p>

          <ul className="auth-highlights">
            <li>
              <span className="highlight-dot" aria-hidden="true" />
              <div>
                <strong>Private by default</strong>
                <span>Your tasks are strictly isolated to your account.</span>
              </div>
            </li>
            <li>
              <span className="highlight-dot" aria-hidden="true" />
              <div>
                <strong>Smart summary views</strong>
                <span>Track pending, overdue, upcoming, and completed work.</span>
              </div>
            </li>
            <li>
              <span className="highlight-dot" aria-hidden="true" />
              <div>
                <strong>Fast search &amp; filters</strong>
                <span>Find any task instantly by status, priority, or keyword.</span>
              </div>
            </li>
          </ul>
        </aside>

        <div className="card auth-card">
          <div className="auth-card-header">
            <h1>{title}</h1>
            <p className="subtitle">{subtitle}</p>
          </div>
          {children}
          {footer && <p className="auth-footer">{footer}</p>}
        </div>
      </div>
    </section>
  );
}
