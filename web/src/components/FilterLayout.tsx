import type { ReactNode } from "react";

export function FilterStack({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border/70">{children}</div>;
}

export function FilterSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-2 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[6.75rem_minmax(0,1fr)] sm:items-start sm:gap-x-4">
      <h3 className="pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-dim sm:pt-2">
        {title}
      </h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function FilterGrid({
  children,
  cols = 4,
}: {
  children: ReactNode;
  cols?: 2 | 3 | 4;
}) {
  const colClass =
    cols === 2
      ? "sm:grid-cols-2"
      : cols === 3
        ? "sm:grid-cols-2 lg:grid-cols-3"
        : "sm:grid-cols-2 lg:grid-cols-4";

  return <div className={`grid gap-2.5 ${colClass}`}>{children}</div>;
}

export function FilterToggleRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

export function FilterToggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label
      className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${
        checked
          ? "border-accent/50 bg-accent/10 text-ink"
          : "border-border bg-surface text-ink-soft hover:border-muted-dim"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-accent"
      />
      {children}
    </label>
  );
}
