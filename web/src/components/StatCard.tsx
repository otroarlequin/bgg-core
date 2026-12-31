import type { ReactNode } from "react";

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  onClick?: () => void;
}

export function StatCard({ label, value, hint, icon, onClick }: StatCardProps) {
  const interactive = onClick != null;
  const className = [
    "rounded-lg border border-border bg-surface-card px-3 py-2 text-left transition",
    interactive
      ? "cursor-pointer hover:border-accent/50 hover:bg-surface-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{label}</p>
        {icon ? <span className="text-accent/80">{icon}</span> : null}
      </div>
      <p className="mt-0.5 text-lg font-semibold tabular-nums tracking-tight text-ink">
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-[11px] leading-snug text-muted-dim">{hint}</p>
      ) : null}
      {interactive ? (
        <p className="mt-1 text-[11px] font-medium text-accent/90">
          Ver en colección
        </p>
      ) : null}
    </>
  );

  if (interactive) {
    return (
      <button type="button" onClick={onClick} className={`${className} w-full`}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
}
