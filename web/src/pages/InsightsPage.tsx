import { useState } from "react";
import { PageHeader } from "../components/PageHeader";
import { SparkIcon } from "../components/icons";
import { InsightsGamesPanel } from "./insights/InsightsGamesPanel";
import { InsightsPlaysPanel } from "./insights/InsightsPlaysPanel";

type InsightsTab = "games" | "plays";

export function InsightsPage() {
  const [tab, setTab] = useState<InsightsTab>("games");

  return (
    <div className="space-y-5">
      <PageHeader
        title="Insights"
        hint="Cómo está compuesta tu estantería y cómo juegas."
        icon={<SparkIcon />}
      />
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["games", "Juegos"],
            ["plays", "Partidas"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${
              tab === id
                ? "bg-accent text-surface"
                : "bg-surface-card text-ink-soft hover:bg-border"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "games" ? <InsightsGamesPanel /> : <InsightsPlaysPanel />}
    </div>
  );
}
