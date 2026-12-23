import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  secondary?: ReactNode;
  className?: string;
}

/**
 * Stage 41 design-system 2.0: one teaching empty state used everywhere.
 * Every empty state says what to do next and offers one clear action.
 */
export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
  secondary,
  className,
}: EmptyStateProps) {
  return (
    <div className={`empty-state ${className ?? ''}`.trim()} role="status">
      <h3 className="empty-state__title">{title}</h3>
      <p className="empty-state__body">{body}</p>
      {(actionLabel && onAction) || secondary ? (
        <div className="empty-state__actions">
          {actionLabel && onAction && (
            <button type="button" className="btn btn-secondary btn-small" onClick={onAction}>
              {actionLabel}
            </button>
          )}
          {secondary}
        </div>
      ) : null}
    </div>
  );
}
