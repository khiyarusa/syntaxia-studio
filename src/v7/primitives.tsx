import { useId, type ReactNode } from 'react';

/**
 * v7 text-layout primitives (plan §8.3).
 * requires: any fa/en string, container width >= its floor.
 * ensures: words wrap at boundaries, never break per character; narrow
 * containers get a `ch` floor; bidi-isolated helpers for handles/code.
 */
export function Label({ children, htmlFor, className = '' }: { children: ReactNode; htmlFor?: string; className?: string }) {
  return (
    <label htmlFor={htmlFor} className={`v7-text v7-label ${className}`.trim()}>
      {children}
    </label>
  );
}

export function BodyText({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`v7-text v7-body ${className}`.trim()}>{children}</p>;
}

export function PanelTitle({ children, id, className = '' }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <h2 id={id} className={`v7-text v7-panel-title ${className}`.trim()}>
      {children}
    </h2>
  );
}

export function ButtonLabel({ children }: { children: ReactNode }) {
  return <span className="v7-button-label">{children}</span>;
}

export function TipText({ children }: { children: ReactNode }) {
  return <span className="v7-text v7-tip-text">{children}</span>;
}

/** Bidi isolation for handles, code, numbers inside RTL sentences. */
export function Bdi({ children, dir = 'ltr' }: { children: ReactNode; dir?: 'ltr' | 'rtl' | 'auto' }) {
  return (
    <bdi dir={dir} className="v7-bdi">
      {children}
    </bdi>
  );
}

/** User-named things (project names, keywords) always get dir="auto". */
export function AutoDir({ children, as: Tag = 'span', className = '' }: { children: ReactNode; as?: 'span' | 'div' | 'p'; className?: string }) {
  return (
    <Tag dir="auto" className={className}>
      {children}
    </Tag>
  );
}

export type V7ButtonVariant = 'primary' | 'quiet' | 'danger';

export function V7Button({
  children,
  variant = 'primary',
  onClick,
  disabled = false,
  type = 'button',
}: {
  children: ReactNode;
  variant?: V7ButtonVariant;
  onClick?: () => void;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      className={`v7-button v7-button--${variant}`}
      onClick={onClick}
      disabled={disabled}
    >
      <ButtonLabel>{children}</ButtonLabel>
    </button>
  );
}

export function V7IconButton({ label, icon, onClick }: { label: string; icon: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" className="v7-icon-button" aria-label={label} title={label} onClick={onClick}>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}

export function V7Input({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="v7-field">
      <Label htmlFor={id}>{label}</Label>
      <input
        id={id}
        className="v7-input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function V7Select({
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
    <div className="v7-field">
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className="v7-select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function V7Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="v7-toggle v7-text">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

export function V7Panel({
  title,
  closeLabel,
  onClose,
  children,
}: {
  title: string;
  closeLabel: string;
  onClose?: () => void;
  children?: ReactNode;
}) {
  const id = useId();
  const titleId = `v7-panel-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <section className="v7-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="v7-panel__head">
        <PanelTitle id={titleId}>{title}</PanelTitle>
        {onClose ? <V7IconButton label={closeLabel} icon="×" onClick={onClose} /> : null}
      </header>
      <div className="v7-panel__body">{children}</div>
    </section>
  );
}

export function V7Tip({
  children,
  dismissLabel,
  onDismiss,
}: {
  children: ReactNode;
  dismissLabel: string;
  onDismiss?: () => void;
}) {
  return (
    <aside className="v7-tip" role="status">
      <TipText>{children}</TipText>
      {onDismiss ? <V7IconButton label={dismissLabel} icon="×" onClick={onDismiss} /> : null}
    </aside>
  );
}

export function V7Toast({ children }: { children: ReactNode }) {
  return (
    <div className="v7-toast v7-text" role="status" aria-live="polite">
      {children}
    </div>
  );
}

export function V7CanvasBackground({ children }: { children?: ReactNode }) {
  return <div className="v7-canvas-bg">{children}</div>;
}

export function V7GoldThread() {
  return <span className="v7-thread" aria-hidden="true" />;
}
