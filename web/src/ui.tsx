import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type Ref, type RefObject } from "react";
import { Check, ChevronDown } from "lucide-react";

export function cx(...classes: (string | false | undefined | null)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "chip" | "card" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-frame hover:bg-ink/85",
  chip: "bg-chip text-ink hover:bg-chip-hover",
  card: "bg-card text-ink shadow-soft hover:bg-chip",
  ghost: "text-ink hover:bg-chip",
};

const PRESS = "transition-[background-color,color,transform,opacity] duration-150 ease-[var(--ease-spring)] active:scale-[0.97] active:duration-75";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; icon?: ReactNode; ref?: Ref<HTMLButtonElement> };

export function Button({ variant = "chip", size = "md", icon, className, children, type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-[18px] [&_svg]:shrink-0",
        PRESS,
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
        "inline-flex shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-35 [&_svg]:shrink-0",
        PRESS,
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

const field = "w-full rounded-2xl bg-chip px-4 text-[16px] text-ink placeholder:text-soft/70 outline-none transition-shadow duration-150 focus:ring-2 focus:ring-ink/80 sm:text-sm";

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

type TextAreaProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: ReactNode;
  maxLength?: number;
  toolbar?: ReactNode;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
};

export function TextArea({ label, value, onChange, hint, maxLength, toolbar, textareaRef, onKeyDown, placeholder }: TextAreaProps) {
  const id = useId();
  const own = useRef<HTMLTextAreaElement>(null);
  const ref = textareaRef ?? own;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 112), 480)}px`;
  }, [value, ref]);
  const ratio = maxLength ? value.length / maxLength : 0;
  return (
    <div>
      <Label htmlFor={id} hint={maxLength && ratio > 0.6 ? `${value.length}/${maxLength}` : undefined}>
        {label}
      </Label>
      <div className="overflow-hidden rounded-2xl bg-chip transition-shadow duration-150 focus-within:ring-2 focus-within:ring-ink/80">
        {toolbar}
        <textarea
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          maxLength={maxLength}
          placeholder={placeholder}
          className="block w-full resize-none bg-transparent px-4 py-3.5 text-[16px] leading-relaxed text-ink outline-none placeholder:text-soft/70 sm:text-sm"
        />
        {maxLength && ratio > 0.6 && (
          <div className="h-1 bg-chip-hover">
            <div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${Math.min(ratio, 1) * 100}%` }} />
          </div>
        )}
      </div>
      {hint && <div className="mt-2.5">{hint}</div>}
    </div>
  );
}

type Option<T extends string> = { value: T; label: ReactNode; icon?: ReactNode; title?: string };

function arrowKeys<T extends string>(event: KeyboardEvent, options: Option<T>[], value: T, onChange: (value: T) => void) {
  const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
  if (!delta) return;
  event.preventDefault();
  const current = options.findIndex((o) => o.value === value);
  const next = options[(current + delta + options.length) % options.length]!;
  onChange(next.value);
  const group = event.currentTarget as HTMLElement;
  requestAnimationFrame(() => group.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
}

export function Segmented<T extends string>({ label, value, onChange, options, hideLabel, size = "md" }: { label: string; value: T; onChange: (value: T) => void; options: Option<T>[]; hideLabel?: boolean; size?: "sm" | "md" }) {
  const active = Math.max(0, options.findIndex((o) => o.value === value));
  const n = options.length;
  return (
    <div>
      {!hideLabel && <Label>{label}</Label>}
      <div role="radiogroup" aria-label={label} onKeyDown={(e) => arrowKeys(e, options, value, onChange)} className="relative flex w-full gap-1 rounded-full bg-chip p-1">
        <span
          aria-hidden
          className="absolute top-1 bottom-1 left-1 rounded-full bg-card shadow-soft transition-transform duration-[280ms] ease-[var(--ease-out)] dark:bg-[#3a3a3a]"
          style={{ width: `calc((100% - 8px - ${(n - 1) * 4}px) / ${n})`, transform: `translateX(calc(${active} * (100% + 4px)))` }}
        />
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              title={option.title}
              onClick={() => onChange(option.value)}
              className={cx(
                "relative z-[1] flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ink [&_svg]:size-4 [&_svg]:shrink-0",
                size === "sm" ? "h-8 text-[12px]" : "h-10 text-[13px]",
                on ? "text-ink" : "text-soft hover:text-ink",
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

export function Toggle({ label, checked, onChange, icon }: { label: string; checked: boolean; onChange: (checked: boolean) => void; icon?: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-center gap-3 rounded-2xl py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
    >
      {icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip text-ink transition-colors group-hover:bg-chip-hover [&_svg]:size-4">{icon}</span>}
      <span className="flex-1 text-sm text-ink">{label}</span>
      <span className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-ink" : "bg-chip-hover")}>
        <span className={cx("absolute top-1 left-1 size-5 rounded-full bg-frame shadow-sm transition-transform duration-300 ease-[var(--ease-spring)]", checked && "translate-x-5")} />
      </span>
    </button>
  );
}

export function Swatches({ label, value, onChange, colors }: { label: string; value: string; onChange: (value: string) => void; colors: string[] }) {
  const id = useId();
  const current = value.toUpperCase();
  const custom = !colors.includes(current);
  return (
    <div>
      <Label htmlFor={id} hint={<span className="font-mono">{current}</span>}>
        {label}
      </Label>
      <div className="flex flex-wrap items-center gap-2.5">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`Cor ${color}`}
            aria-pressed={current === color}
            onClick={() => onChange(color)}
            className="relative flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-card transition-transform duration-200 ease-[var(--ease-spring)] hover:scale-110 focus-visible:outline-2 focus-visible:outline-ink aria-pressed:ring-2 aria-pressed:ring-ink"
            style={{ background: color }}
          >
            {current === color && <Check className="size-4 text-black/70" />}
          </button>
        ))}
        <label
          htmlFor={id}
          className={cx("relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-offset-2 ring-offset-card transition-transform duration-200 hover:scale-110", custom && "ring-2 ring-ink")}
          style={{ background: custom ? current : "conic-gradient(#FF375F, #FF9F0A, #FFD60A, #30D158, #0A84FF, #BF5AF2, #FF375F)" }}
          title="Outra cor"
        >
          <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
    </div>
  );
}

export type MenuItem = { label: string; hint?: string; tag?: string; icon?: ReactNode; onSelect: () => void };

export function Menu({ label, icon, items, variant = "primary", busy }: { label: string; icon?: ReactNode; items: MenuItem[]; variant?: Variant; busy?: string }) {
  const [state, setState] = useState<"closed" | "open" | "closing">("closed");
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = (focusTrigger = true) => {
    setState((s) => (s === "open" ? "closing" : s));
    window.setTimeout(() => setState("closed"), 120);
    if (focusTrigger) trigger.current?.focus();
  };
  useEffect(() => {
    if (state !== "open") return;
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [state]);
  const onKeyDown = (event: KeyboardEvent) => {
    const all = [...(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      all[(at + (event.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    }
  };
  const open = state !== "closed";
  return (
    <div ref={ref} className="relative" onKeyDown={onKeyDown}>
      <Button
        ref={trigger}
        variant={variant}
        icon={icon}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!!busy}
        onClick={() => (state === "open" ? close() : setState("open"))}
        className="max-sm:px-3.5"
      >
        <span className="max-sm:hidden">{busy ?? label}</span>
        {!busy && <ChevronDown className={cx("-mr-1 transition-transform duration-200 max-sm:hidden", state === "open" && "rotate-180")} />}
      </Button>
      {open && (
        <div
          role="menu"
          className={cx(
            "absolute top-full right-0 z-30 mt-2 w-72 origin-top-right rounded-3xl bg-card p-2 shadow-float",
            state === "open" ? "animate-pop" : "opacity-0 transition-opacity duration-[120ms]",
          )}
        >
          {items.map((item, i) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                item.onSelect();
              }}
              className="animate-fade flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-chip focus-visible:bg-chip focus-visible:outline-none"
              style={{ animationDelay: `${i * 20}ms` }}
            >
              {item.icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-chip text-ink [&_svg]:size-4">{item.icon}</span>}
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium text-ink">{item.label}</span>
                {item.hint && <span className="text-xs text-soft">{item.hint}</span>}
              </span>
              {item.tag && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-[#121212]">{item.tag}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Notice({ tone = "warn", children }: { tone?: "warn" | "bad"; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("animate-fade flex items-start gap-3 rounded-2xl px-4 py-3 text-[13px] leading-snug", tone === "warn" ? "bg-accent/25 text-ink" : "bg-rose-500/12 text-rose-700 dark:text-rose-300")}>
      <span className={cx("mt-1.5 size-2 shrink-0 rounded-full", tone === "warn" ? "bg-accent-strong" : "bg-rose-500")} />
      <span>{children}</span>
    </div>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <rect x="14" y="6.5" width="11.5" height="15" rx="2.6" fill="var(--color-frame)" opacity="0.35" />
      <rect x="6.5" y="10.5" width="11.5" height="15" rx="2.6" fill="var(--color-accent)" />
      <rect x="9" y="14" width="6.5" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="9" y="17.4" width="4" height="1.8" rx="0.9" fill="currentColor" />
    </svg>
  );
}

type Toast = { id: number; message: string; action?: { label: string; run: () => void } };
const listeners = new Set<(toasts: Toast[]) => void>();
let toasts: Toast[] = [];

const emit = () => listeners.forEach((listener) => listener(toasts));

export function notify(message: string, action?: Toast["action"]) {
  const toast = { id: Date.now() + Math.random(), message, action };
  toasts = [...toasts.slice(-2), toast];
  emit();
  window.setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== toast.id);
    emit();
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
        <div key={toast.id} className="animate-rise pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-sm text-frame shadow-float">
          <span className="py-1">{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action!.run();
                toasts = toasts.filter((t) => t.id !== toast.id);
                emit();
              }}
              className="rounded-full bg-frame/15 px-3 py-1.5 text-[13px] font-medium text-frame transition-colors hover:bg-frame/25"
            >
              {toast.action.label}
            </button>
          )}
          {!toast.action && <span className="w-3" />}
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
