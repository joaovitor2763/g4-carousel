import { useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { IconButton, Logo } from "./ui";

function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? "light");
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    setTheme(next);
  };
  return { theme, toggle };
}

export function Shell({ nav, actions, children, compact }: { nav?: ReactNode; actions?: ReactNode; children: ReactNode; compact?: boolean }) {
  const { theme, toggle } = useTheme();
  return (
    <div className="min-h-dvh p-0 sm:p-3 lg:p-5">
      <div className="min-h-dvh bg-frame sm:min-h-[calc(100dvh-1.5rem)] sm:rounded-[36px] sm:shadow-soft sm:ring-[6px] sm:ring-rim lg:min-h-[calc(100dvh-2.5rem)] lg:rounded-[44px] lg:ring-[8px]">
        <header className="sticky top-0 z-20 flex items-center gap-2 sm:gap-3 rounded-t-[inherit] bg-frame/85 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xl sm:px-6 sm:pt-5 lg:px-8">
          <a href="/" className={`flex shrink-0 items-center gap-2.5 rounded-full pr-2 focus-visible:outline-2 focus-visible:outline-ink ${compact ? "max-sm:hidden" : ""}`} aria-label="G4 Carrossel, início">
            <Logo className="size-7 text-ink sm:size-8" />
            <span className="hidden text-[15px] font-semibold tracking-tight text-ink md:inline">Carrossel</span>
          </a>
          <div className="flex min-w-0 flex-1 items-center gap-2">{nav}</div>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <IconButton label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"} onClick={toggle} className={compact ? "max-sm:hidden" : undefined}>
              {theme === "dark" ? <Sun /> : <Moon />}
            </IconButton>
          </div>
        </header>
        <main className="px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
