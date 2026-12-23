import {
  Children,
  Component,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ChangeEvent,
  type ErrorInfo,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle2, AlertTriangle, Check, ChevronDown } from 'lucide-react';

export class PageErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page render error', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="card page-error">
          <EmptyState
            title="This page hit an unexpected error"
            body={this.state.error.message || 'Reload the page to try again.'}
          />
          <Button onClick={() => window.location.reload()}>Reload page</Button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function formatMoney(kobo: number | string | bigint | null | undefined): string {
  if (kobo === null || kobo === undefined) return '₦0';
  const value = Number(kobo) / 100;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatNumber(value: number | string | null | undefined): string {
  return new Intl.NumberFormat('en-NG').format(Number(value ?? 0));
}

export function formatDate(value: string | Date | null | undefined, withTime = true): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .toLowerCase()
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

const POSITIVE = ['ACTIVE', 'SUCCESS', 'APPROVED', 'PUBLISHED', 'SENT', 'COMPLETED', 'RELEASED', 'RESOLVED', 'VERIFIED', 'PAID'];
const WARNING = ['PENDING', 'PENDING_REVIEW', 'PROCESSING', 'HELD', 'OPEN', 'SCHEDULED', 'UNDER_REVIEW', 'COMMISSION_PENDING', 'AWAITING_PAYMENT'];
const NEGATIVE = ['FAILED', 'REJECTED', 'SUSPENDED', 'CANCELLED', 'DISPUTED', 'BANNED', 'EXPIRED', 'CLAWED_BACK'];

export function StatusBadge({ value }: { value: string | null | undefined }) {
  const status = (value ?? 'UNKNOWN').toUpperCase();
  const tone = POSITIVE.includes(status)
    ? 'success'
    : NEGATIVE.includes(status)
      ? 'danger'
      : WARNING.includes(status)
        ? 'warning'
        : 'neutral';
  return <span className={`badge badge-${tone}`}>{titleCase(status)}</span>;
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  variant = 'primary',
  loading = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }) {
  const [clicked, setClicked] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function handleClick(event: ReactMouseEvent<HTMLButtonElement>) {
    if (loading || props.disabled) {
      event.preventDefault();
      return;
    }
    setClicked(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setClicked(false), 500);
    props.onClick?.(event);
  }

  return (
    <button
      {...props}
      className={`btn btn-${variant}${loading ? ' is-loading' : ''}${clicked ? ' is-clicked' : ''} ${className}`}
      aria-busy={loading}
      disabled={loading || props.disabled}
      onClick={handleClick}
    >
      {loading ? <span className="spinner" /> : null}
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ''}`} />;
}

interface SelectOptionItem {
  value: string;
  label: string;
  disabled: boolean;
}

function collectSelectOptions(children: ReactNode): SelectOptionItem[] {
  const options: SelectOptionItem[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const element = child as ReactElement<{ value?: unknown; disabled?: boolean; children?: ReactNode }>;
    if (element.type === 'option') {
      const label = Children.toArray(element.props.children)
        .map((part) => (typeof part === 'string' || typeof part === 'number' ? part : ''))
        .join('');
      options.push({
        value: element.props.value !== undefined ? String(element.props.value) : label,
        label,
        disabled: Boolean(element.props.disabled),
      });
      return;
    }
    if (element.props.children) options.push(...collectSelectOptions(element.props.children));
  });
  return options;
}

export function Select({
  children,
  className = '',
  value,
  onChange,
  disabled = false,
  id,
  name,
}: SelectHTMLAttributes<HTMLSelectElement>) {
  const options = collectSelectOptions(children);
  const selectedValue = value === undefined || value === null ? '' : String(value);
  const selected = options.find((option) => option.value === selectedValue) ?? options[0];
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<{ left: number; top: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuHeight = Math.min(292, options.length * 38 + 16);
    const openUp = window.innerHeight - rect.bottom < menuHeight + 12 && rect.top > menuHeight;
    setPosition({
      left: rect.left,
      top: openUp ? rect.top - menuHeight - 6 : rect.bottom + 6,
      width: rect.width,
    });
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handlePointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    const handleReposition = () => updatePosition();
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  function openMenu() {
    if (disabled) return;
    const index = Math.max(0, options.findIndex((option) => option.value === selectedValue));
    setActiveIndex(index);
    setOpen(true);
  }

  function choose(option: SelectOptionItem | undefined) {
    if (!option || option.disabled) return;
    setOpen(false);
    triggerRef.current?.focus();
    if (option.value === selectedValue) return;
    const event = {
      target: { value: option.value },
      currentTarget: { value: option.value },
    } as unknown as ChangeEvent<HTMLSelectElement>;
    onChange?.(event);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(options.length - 1, index + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(0, index - 1));
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(options[activeIndex]);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div className="select-wrap">
      <button
        ref={triggerRef}
        id={id}
        name={name}
        type="button"
        className={`input select-trigger ${className}`}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleKeyDown}
      >
        <span className="select-value">{selected?.label ?? 'Select…'}</span>
        <ChevronDown size={16} className="select-chevron" />
      </button>
      {open && position
        ? createPortal(
            <div
              ref={menuRef}
              className="select-menu"
              role="listbox"
              style={{ left: position.left, top: position.top, width: position.width }}
            >
              {options.map((option, index) => (
                <button
                  key={`${option.value}-${index}`}
                  type="button"
                  role="option"
                  aria-selected={option.value === selectedValue}
                  className={`select-option ${index === activeIndex ? 'is-active' : ''} ${option.value === selectedValue ? 'is-selected' : ''}`}
                  disabled={option.disabled}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => choose(option)}
                >
                  <span>{option.label}</span>
                  {option.value === selectedValue ? <Check size={15} /> : null}
                </button>
              ))}
              {options.length === 0 ? <div className="select-empty">No options available.</div> : null}
            </div>,
            document.querySelector('.admin-app') ?? document.body,
          )
        : null}
    </div>
  );
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`input textarea ${props.className ?? ''}`} />;
}

export function Table({
  headers,
  children,
  empty = 'Nothing here yet.',
  loading = false,
}: {
  headers: string[];
  children: ReactNode;
  empty?: string;
  loading?: boolean;
}) {
  const childCount = Children.count(children);
  const hasRows = childCount > 0;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={headers.length} className="table-empty">
                <span className="spinner dark" /> Loading…
              </td>
            </tr>
          ) : null}
          {!loading && !hasRows ? (
            <tr>
              <td colSpan={headers.length} className="table-empty">
                {empty}
              </td>
            </tr>
          ) : null}
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(totalPages, 1);
  return (
    <div className="pagination">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </Button>
      <span>
        Page {page} of {pages}
      </span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </Button>
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className={`modal ${wide ? 'modal-wide' : ''}`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

interface ToastContextValue {
  notify: (message: string, tone?: 'success' | 'error') => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="toast-stack">
        {items.map((item) => (
          <div key={item.id} className={`toast toast-${item.tone}`}>
            {item.tone === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {body ? <p>{body}</p> : null}
    </div>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="tabs">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          className={tab.value === value ? 'active' : ''}
          onClick={() => onChange(tab.value)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
