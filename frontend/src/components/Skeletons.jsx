export function PageSkeleton() {
  return (
    <div
      className="page-container skeleton-page"
      role="status"
      aria-live="polite"
      aria-label="Loading page"
    >
      <span className="sr-only">Loading content...</span>
      <div className="card skeleton-card">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-subtitle" />
        <div className="skeleton-lines">
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line skeleton-line-short" />
        </div>
      </div>
    </div>
  );
}

export function DashboardTasksSkeleton() {
  return (
    <div
      className="skeleton-task-list"
      role="status"
      aria-live="polite"
      aria-label="Loading tasks"
    >
      <span className="sr-only">Loading tasks...</span>
      {[1, 2, 3, 4].map((idx) => (
        <div key={idx} className="card skeleton-task-card">
          <div className="skeleton skeleton-circle" />
          <div className="skeleton-task-body">
            <div className="skeleton skeleton-line skeleton-line-med" />
            <div className="skeleton skeleton-line skeleton-line-short" />
          </div>
          <div className="skeleton-task-actions">
            <div className="skeleton skeleton-pill" />
            <div className="skeleton skeleton-pill" />
          </div>
        </div>
      ))}
    </div>
  );
}
