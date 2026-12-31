import type { ReactNode } from "react";
import { PageHeader } from "../components/PageHeader";
import {
  FlagIcon,
  RepeatIcon,
  SettingsIcon,
  SwapIcon,
  TerminalIcon,
} from "../components/icons";

function Section({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 border-b border-border pb-2">
        {icon ? (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent/10 text-accent">
            {icon}
          </span>
        ) : null}
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function CodeBlock({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl border border-border bg-surface-card p-3 text-xs leading-relaxed text-ink-soft">
      <code>{children}</code>
    </pre>
  );
}

function CmdTable({
  rows,
}: {
  rows: Array<{ name: string; detail: string }>;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-surface-card text-xs uppercase tracking-wide text-muted-dim">
          <tr>
            <th className="px-3 py-2 font-medium">Comando / acción</th>
            <th className="px-3 py-2 font-medium">Detalle</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr key={row.name} className="bg-surface-raised/40">
              <td className="px-3 py-2 align-top font-mono text-xs text-accent">
                {row.name}
              </td>
              <td className="px-3 py-2 text-ink-soft">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CommandsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Comandos de operación"
        hint={
          <>
            Referencia para controlar la app en local y en Fly. La misma guía vive en
            GitHub:{" "}
            <a
              href="https://github.com/otroarlequin/bgg-core/blob/master/docs/COMMANDS.md"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-accent hover:underline"
            >
              docs/COMMANDS.md
            </a>
            . Deploy detallado en{" "}
            <a
              href="https://github.com/otroarlequin/bgg-core/blob/master/DEPLOY.md"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-accent hover:underline"
            >
              DEPLOY.md
            </a>
            .
          </>
        }
        icon={<TerminalIcon />}
      />

      <Section title="Arranque local" icon={<TerminalIcon />}>
        <CodeBlock>{`npm install
npm install --prefix web
cp .env.example .env   # BGG_TOKEN + BGG_USERNAME

npm run dev            # API personal :3001 + web :5173
npm run dev:api
npm run dev:web
npm run dev:profile:all  # Profile :3002 + Vite → /profile`}</CodeBlock>
      </Section>

      <Section title="Sync con BoardGameGeek" icon={<RepeatIcon />}>
        <p className="text-sm text-muted">
          Refresca colección y partidas en la instancia donde estés (local o Fly).
          No toca duels ni purchase reviews. Username: el de{" "}
          <strong className="font-medium text-ink-soft">Configuración</strong> (DB)
          o, si no hay, <code className="text-ink-soft">BGG_USERNAME</code>. Token:{" "}
          <code className="text-ink-soft">BGG_TOKEN</code>.
        </p>
        <CmdTable
          rows={[
            {
              name: "Configuración → Sincronizar con BGG",
              detail: "Engranaje en el header (recomendado en Fly y local).",
            },
            {
              name: "GET/PUT /api/settings",
              detail: "Username BGG; al cambiar con datos, wipe confirmado.",
            },
            {
              name: "POST /api/sync",
              detail: 'Body opcional: { "collection": true, "plays": true }.',
            },
            {
              name: "npm run sync:collection",
              detail:
                "CLI; sync completa. --incremental para solo cambios. Tras el XML lee Date Added público de BGG.",
            },
            {
              name: "npm run sync:plays",
              detail: "CLI; sync completa. --incremental para solo cambios. Username DB→env.",
            },
            {
              name: "npm run sync:things",
              detail: "Metadatos /thing; --force para re-sync. No está en el botón.",
            },
            {
              name: "POST /api/cron/bgg-sync",
              detail:
                "Fly, diario vía GitHub Actions (misma corrida que Market). Sync completa; máx. 1×/20 h; ?force=1 lo salta.",
            },
          ]}
        />
      </Section>

      <Section title="Reconcile local ↔ Fly" icon={<SwapIcon />}>
        <p className="text-sm text-muted">
          Dos SQLite (PC y volumen Fly). Se alinean solo cuando lo pidas para no
          perder duels / reviews.
        </p>
        <CmdTable
          rows={[
            {
              name: "npm run db:status",
              detail: "Reporte de discrepancias; no escribe.",
            },
            {
              name: "npm run db:pull",
              detail: "Fly → local. Backup en data/backups/.",
            },
            {
              name: "npm run db:push",
              detail:
                "Sync BGG local + local → Fly. Unión + asserts; fail-closed sin remoto. --skip-bgg-sync omite el sync.",
            },
            {
              name: "npm run db:upload",
              detail: "Alias deprecado de db:push.",
            },
          ]}
        />
        <div className="rounded-xl border border-border bg-surface-card/60 p-3 text-sm text-ink-soft">
          <p className="font-medium text-ink">Al volver a casa</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
            <li>
              <code className="text-ink-soft">npm run db:status</code>
            </li>
            <li>
              <code className="text-ink-soft">npm run db:pull</code> si Fly tiene
              datos de app nuevos
            </li>
            <li>Opcional: sync BGG en local si collection/plays remotos iban adelante</li>
            <li>
              <code className="text-ink-soft">npm run db:push</code> solo si local
              tiene app data que Fly no
            </li>
          </ol>
        </div>
        <CodeBlock>{`npm run db:status -- --app bgg-core --local ./data/bgg.db
npm run db:push -- --fail-on-conflict
npm run db:push -- --skip-download --old ./tmp/remote.db
npm run db:push -- --local-only --old ./tmp/remote.db --out ./data/bgg-merged.db`}</CodeBlock>
        <p className="text-xs text-muted">
          <code className="text-ink-soft">--i-know-this-can-wipe-app-data</code>{" "}
          permite push sin remoto: peligroso, puede borrar duels/reviews de prod.
        </p>
      </Section>

      <Section title="Deploy (Fly.io)" icon={<FlagIcon />}>
        <CodeBlock>{`fly deploy
fly secrets set BGG_TOKEN="…" BGG_USERNAME="…" APP_PASSWORD="…" -a bgg-core
fly apps restart bgg-core
fly machine start -a bgg-core   # si está dormida`}</CodeBlock>
        <p className="text-sm text-muted">
          Guía completa en el repo:{" "}
          <a
            href="https://github.com/otroarlequin/bgg-core/blob/master/DEPLOY.md"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-accent hover:underline"
          >
            DEPLOY.md
          </a>
          .
        </p>
      </Section>

      <Section title="Otros CLI" icon={<SettingsIcon />}>
        <CodeBlock>{`npm run query:collection -- --own --min-rating 8
npm run activity:duel -- create --from 2026-01-01 --to 2026-06-30
npm test
npm run build:all`}</CodeBlock>
      </Section>

      <Section title="Qué no hacer" icon={<FlagIcon />}>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted">
          <li>
            No subas un <code className="text-ink-soft">.db</code> local a Fly con{" "}
            <code className="text-ink-soft">sftp put</code> manual sin merge: puedes
            perder <code className="text-ink-soft">duel_*</code> y{" "}
            <code className="text-ink-soft">purchase_reviews</code>.
          </li>
          <li>
            No añadas crons con despertares propios: el sync BGG diario y las
            alertas de precio van en la misma corrida (2×/día) para no gastar Fly
            ni rate limit de BGG.
          </li>
        </ul>
      </Section>
    </div>
  );
}
