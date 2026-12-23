import { useId, type ChangeEvent, type ReactNode } from 'react';

/** Design System 4.0 primitives — tokens only, keyboard + aria + reduced-motion. */

type ButtonVariant = 'primary' | 'ghost' | 'quiet' | 'danger';

export function V6Button({
  variant = 'primary',
  children,
  onClick,
  disabled,
  type = 'button',
}: {
  variant?: ButtonVariant;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      className={`v6-btn v6-btn--${variant}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function V6Card({
  title,
  hint,
  icon,
  primary,
  onClick,
  children,
}: {
  title: string;
  hint?: string;
  icon?: ReactNode;
  primary?: boolean;
  onClick?: () => void;
  children?: ReactNode;
}) {
  const body = (
    <>
      {icon ? (
        <span className="v6-card__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <strong>{title}</strong>
      {hint ? <span className="v6-card__hint">{hint}</span> : null}
      {children}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        className={`v6-card v6-card--interactive${primary ? ' is-primary' : ''}`}
        onClick={onClick}
      >
        {body}
      </button>
    );
  }
  return <div className={`v6-card${primary ? ' is-primary' : ''}`}>{body}</div>;
}

export function V6PanelShell({
  title,
  hint,
  closeLabel,
  onClose,
  children,
  labelledBy,
}: {
  title: string;
  hint?: string;
  closeLabel: string;
  onClose?: () => void;
  children?: ReactNode;
  labelledBy?: string;
}) {
  const generated = useId();
  const titleId = labelledBy ?? `v6-panel-${generated.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <section className="v6-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="v6-panel__head">
        <div>
          <h2 id={titleId}>{title}</h2>
          {hint ? <p className="v6-hint">{hint}</p> : null}
        </div>
        {onClose ? (
          <button type="button" className="v6-icon-close" aria-label={closeLabel} onClick={onClose}>
            ×
          </button>
        ) : null}
      </header>
      <div className="v6-panel__body">{children}</div>
    </section>
  );
}

export function V6Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="v6-toggle">
      <input
        type="checkbox"
        className="v6-sr-only"
        checked={checked}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.checked)}
      />
      <span className="v6-toggle__track" aria-hidden="true">
        <span className="v6-toggle__thumb" />
      </span>
      <span className="v6-toggle__copy">
        <strong>{label}</strong>
        {hint ? <small>{hint}</small> : null}
      </span>
    </label>
  );
}

export function V6Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
}) {
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));
  return (
    <div className="v6-segmented" role="radiogroup" aria-label={label}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={`v6-segmented__item${selected ? ' is-active' : ''}`}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
              event.preventDefault();
              const step = event.key === 'ArrowRight' ? 1 : -1;
              const next = (activeIndex + step + options.length) % options.length;
              onChange(options[next].value);
              const group = event.currentTarget.parentElement;
              const buttons = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
              buttons?.[next]?.focus();
            }}
            data-index={index}
          >
            {option.label}
          </button>
        );
      })}
      <span className="v6-segmented__thumb" style={{ '--seg-index': activeIndex } as React.CSSProperties} aria-hidden="true" />
    </div>
  );
}

export function V6Slider({
  label,
  min,
  max,
  value,
  valueLabel,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  valueLabel: string;
  onChange: (next: number) => void;
}) {
  const id = useId();
  return (
    <div className="v6-slider">
      <div className="v6-slider__head">
        <label htmlFor={id}>{label}</label>
        <span className="v6-slider__bubble">{valueLabel}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={valueLabel}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function V6TextInput({
  label,
  value,
  placeholder,
  error,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  error?: string;
  onChange: (next: string) => void;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className="v6-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={`v6-input${error ? ' is-invalid' : ''}`}
        value={value}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        dir="auto"
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? (
        <small id={errorId} className="v6-field__error" role="alert">
          {error}
        </small>
      ) : null}
    </div>
  );
}

export function V6Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (next: string) => void;
}) {
  const id = useId();
  return (
    <label className="v6-field" htmlFor={id}>
      <span>{label}</span>
      <select id={id} className="v6-select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function V6ListRow({
  label,
  hint,
  onSelect,
  onRemove,
  removeLabel,
}: {
  label: string;
  hint?: string;
  onSelect?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <div className="v6-list-row">
      <button type="button" className="v6-list-row__main" onClick={onSelect}>
        <strong>{label}</strong>
        {hint ? <small>{hint}</small> : null}
      </button>
      {onRemove && removeLabel ? (
        <button type="button" className="v6-icon-close" aria-label={`${removeLabel} — ${label}`} onClick={onRemove}>
          ×
        </button>
      ) : null}
    </div>
  );
}

export function V6EmptyState({
  title,
  body,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
  icon?: ReactNode;
}) {
  return (
    <div className="v6-empty">
      {icon ? (
        <span className="v6-empty__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <h3>{title}</h3>
      <p>{body}</p>
      <V6Button variant="primary" onClick={onAction}>
        {actionLabel}
      </V6Button>
    </div>
  );
}

export function V6Skeleton({ label }: { label: string }) {
  return (
    <div className="v6-skeleton" role="status" aria-busy="true">
      <span className="v6-sr-only">{label}</span>
      <span className="v6-skeleton__line" aria-hidden="true" />
      <span className="v6-skeleton__line v6-skeleton__line--short" aria-hidden="true" />
    </div>
  );
}

export function V6Toast({
  message,
  actionLabel,
  onAction,
  onDismiss,
}: {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div className="v6-toast" role="status" aria-live="polite">
      <span>{message}</span>
      {actionLabel && onAction ? (
        <button type="button" className="v6-toast__action" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
      {onDismiss ? (
        <button type="button" className="v6-toast__close" aria-label={actionLabel ?? '×'} onClick={onDismiss}>
          ×
        </button>
      ) : null}
    </div>
  );
}

export function V6ProgressWhisper({
  current,
  total,
  label,
}: {
  current: number;
  total: number;
  label: string;
}) {
  return (
    <p className="v6-progress" role="status" aria-live="polite">
      {label}
      <span className="v6-progress__track" aria-hidden="true">
        <span
          className="v6-progress__fill"
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, current / Math.max(1, total)))})` }}
        />
      </span>
    </p>
  );
}

export function V6Celebration({ label }: { label: string }) {
  const pieces = Array.from({ length: 12 }, (_, index) => index);
  return (
    <div className="v6-celebration" role="status" aria-live="polite">
      <span className="v6-celebration__text">{label}</span>
      <span className="v6-confetti" aria-hidden="true">
        {pieces.map((piece) => (
          <span key={piece} className={`v6-confetti__piece v6-confetti__piece--${piece % 4}`} style={{ '--piece': piece } as React.CSSProperties} />
        ))}
      </span>
    </div>
  );
}

export function V6ErrorBanner({
  message,
  actionLabel,
  onAction,
}: {
  message: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="v6-error" role="alert">
      <span>{message}</span>
      <V6Button variant="ghost" onClick={onAction}>
        {actionLabel}
      </V6Button>
    </div>
  );
}

export type V6MascotMood = 'idle' | 'blink' | 'celebrate';

export function V6Mascot({
  label,
  mood = 'idle',
  size = 96,
}: {
  label: string;
  mood?: V6MascotMood;
  size?: number;
}) {
  return (
    <svg
      className={`v6-mascot v6-mascot--${mood}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
    >
      <g className="v6-mascot__body">
        <path d="M24 48 L30 14 L48 34 Z" className="v6-mascot__ear" />
        <path d="M96 48 L90 14 L72 34 Z" className="v6-mascot__ear" />
        <ellipse cx="60" cy="66" rx="40" ry="34" className="v6-mascot__fur" />
        <ellipse cx="60" cy="76" rx="24" ry="18" className="v6-mascot__muzzle" />
        <g className="v6-mascot__eyes">
          <circle cx="45" cy="60" r="4" className="v6-mascot__eye" />
          <circle cx="75" cy="60" r="4" className="v6-mascot__eye" />
        </g>
        <path d="M55 76 Q60 81 65 76" className="v6-mascot__smile" />
        <path d="M98 70 Q112 58 108 42 Q100 52 96 62 Z" className="v6-mascot__tail" />
      </g>
    </svg>
  );
}
