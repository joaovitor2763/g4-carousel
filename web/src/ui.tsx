import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

export function cx(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "chip" | "card" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-frame hover:bg-ink/85",
  chip: "bg-chip text-ink hover:bg-chip-hover",
  card: "bg-card text-ink shadow-soft hover:bg-card/70",
  ghost: "text-ink hover:bg-chip",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; icon?: ReactNode };

export function Button({ variant = "chip", size = "md", icon, className, children, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[18px] [&_svg]:shrink-0",
        size === "sm" ? "h-9 px-3.5 text-[13px]" : "h-11 px-5 text-sm",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ label, variant = "chip", size = "md", className, children, ...props }: ButtonProps & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-35 [&_svg]:shrink-0",
        size === "sm" ? "size-9 [&_svg]:size-4" : "size-11 [&_svg]:size-[18px]",
        VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-[28px] bg-card p-5 shadow-soft sm:p-6", className)}>
      {(title || action) && (
        <header className="mb-5 flex min-h-9 items-center justify-between gap-3">
          {title && <h2 className="text-[17px] font-medium tracking-tight text-ink">{title}</h2>}
          {action}
        </header>
      )}
      <div className="flex flex-col gap-5">{children}</div>
    </section>
  );
}

export function Label({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[13px] font-medium text-soft">
        {children}
      </label>
      {hint && <span className="text-xs text-soft/80">{hint}</span>}
    </div>
  );
}

const field = "w-full rounded-2xl bg-chip px-4 text-[16px] text-ink placeholder:text-soft/70 outline-none transition-shadow focus:ring-2 focus:ring-ink sm:text-sm";

export function TextInput({ label, value, onChange, placeholder, prefix, maxLength, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; prefix?: string; maxLength?: number; hint?: ReactNode }) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id} hint={hint}>
        {label}
      </Label>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm text-soft">{prefix}</span>}
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} className={cx(field, "h-12", prefix && "pl-8")} />
      </div>
    </div>
  );
}

export function TextArea({ label, value, onChange, hint, maxLength, footer }: { label: string; value: string; onChange: (value: string) => void; hint?: ReactNode; maxLength?: number; footer?: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 168), 480)}px`;
  }, [value]);
  return (
    <div>
      <Label htmlFor={id} hint={maxLength ? `${value.length}/${maxLength}` : undefined}>
        {label}
      </Label>
      <textarea ref={ref} id={id} value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} className={cx(field, "resize-none py-3.5 leading-relaxed")} />
      {hint && <div className="mt-2.5">{hint}</div>}
      {footer}
    </div>
  );
}

type Option<T extends string> = { value: T; label: ReactNode; icon?: ReactNode };

export function Segmented<T extends string>({ label, value, onChange, options, hideLabel }: { label: string; value: T; onChange: (value: T) => void; options: Option<T>[]; hideLabel?: boolean }) {
  return (
    <div>
      {!hideLabel && <Label>{label}</Label>}
      <div role="radiogroup" aria-label={label} className="flex w-full gap-1 rounded-full bg-chip p-1">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={cx(
                "flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-all duration-200 focus-visible:outline-2 focus-visible:outline-ink [&_svg]:size-4",
                active ? "bg-card text-ink shadow-soft dark:bg-[#3a3a3a]" : "text-soft hover:text-ink",
              )}
            >
              {option.icon}
              <span className="truncate">{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Chips<T extends string>({ label, value, onChange, options, hint }: { label: string; value: T; onChange: (value: T) => void; options: Option<T>[]; hint?: ReactNode }) {
  return (
    <div>
      <Label hint={hint}>{label}</Label>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={cx(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                active ? "bg-ink text-frame" : "bg-chip text-ink hover:bg-chip-hover",
              )}
            >
              {option.icon}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange, icon }: { label: string; checked: boolean; onChange: (checked: boolean) => void; icon?: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-center gap-3 rounded-2xl py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
    >
      {icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip text-ink [&_svg]:size-4">{icon}</span>}
      <span className="flex-1 text-sm text-ink">{label}</span>
      <span className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-ink" : "bg-chip-hover")}>
        <span className={cx("absolute top-1 left-1 size-5 rounded-full bg-frame shadow-sm transition-transform duration-200", checked && "translate-x-5")} />
      </span>
    </button>
  );
}

export function Swatches({ label, value, onChange, colors }: { label: string; value: string; onChange: (value: string) => void; colors: string[] }) {
  const id = useId();
  const custom = !colors.includes(value.toUpperCase());
  return (
    <div>
      <Label htmlFor={id} hint={value.toUpperCase()}>
        {label}
      </Label>
      <div className="flex flex-wrap items-center gap-2.5">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Cor ${color}`}
            aria-pressed={value.toUpperCase() === color}
            onClick={() => onChange(color)}
            className="relative flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ink aria-pressed:ring-2 aria-pressed:ring-ink"
            style={{ background: color }}
          >
            {value.toUpperCase() === color && <Check className="size-4 text-black/70" />}
          </button>
        ))}
        <label
          htmlFor={id}
          className={cx("relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-offset-2 ring-offset-card", custom && "ring-2 ring-ink")}
          style={{ background: "conic-gradient(#FF375F, #FF9F0A, #FFD60A, #30D158, #0A84FF, #BF5AF2, #FF375F)" }}
          title="Outra cor"
        >
          <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
    </div>
  );
}

export type MenuItem = { label: string; hint?: string; icon?: ReactNode; onSelect: () => void };

export function Menu({ label, icon, items, variant = "primary" }: { label: string; icon?: ReactNode; items: MenuItem[]; variant?: Variant }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button variant={variant} icon={icon} aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="max-sm:px-3.5">
        <span className="max-sm:hidden">{label}</span>
        <ChevronDown className={cx("-mr-1 transition-transform duration-200 max-sm:hidden", open && "rotate-180")} />
      </Button>
      {open && (
        <div role="menu" className="animate-pop absolute top-full right-0 z-30 mt-2 w-72 origin-top-right rounded-3xl bg-card p-2 shadow-float">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-chip focus-visible:bg-chip focus-visible:outline-none"
            >
              {item.icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip text-ink [&_svg]:size-4">{item.icon}</span>}
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-ink">{item.label}</span>
                {item.hint && <span className="text-xs text-soft">{item.hint}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Notice({ tone = "warn", children }: { tone?: "warn" | "bad"; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("flex items-start gap-3 rounded-2xl px-4 py-3 text-[13px] leading-snug", tone === "warn" ? "bg-accent/25 text-ink" : "bg-rose-500/12 text-rose-700 dark:text-rose-300")}>
      <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", tone === "warn" ? "bg-accent-strong" : "bg-rose-500")} />
      <span>{children}</span>
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <path d="M16 2c1.2 7.4 6.6 12.8 14 14-7.4 1.2-12.8 6.6-14 14-1.2-7.4-6.6-12.8-14-14C9.4 14.8 14.8 9.4 16 2Z" fill="currentColor" />
      <path d="M16 9.5c.7 3.4 3.1 5.8 6.5 6.5-3.4.7-5.8 3.1-6.5 6.5-.7-3.4-3.1-5.8-6.5-6.5 3.4-.7 5.8-3.1 6.5-6.5Z" fill="var(--color-accent)" />
    </svg>
  );
}

type Toast = { id: number; message: string };
const listeners = new Set<(toasts: Toast[]) => void>();
let toasts: Toast[] = [];

export function notify(message: string) {
  const toast = { id: Date.now() + Math.random(), message };
  toasts = [...toasts, toast];
  listeners.forEach((listener) => listener(toasts));
  window.setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== toast.id);
    listeners.forEach((listener) => listener(toasts));
  }, 5000);
}

export function Toasts() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    listeners.add(setItems);
    return () => void listeners.delete(setItems);
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4">
      {items.map((toast) => (
        <div key={toast.id} className="animate-pop rounded-full bg-ink px-5 py-3 text-sm text-frame shadow-float">
          {toast.message}
        </div>
      ))}
    </div>
  );
}

export function formatRelative(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  for (const [unit, size] of units) if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  return "agora";
}
