import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isAdmin } from "@/lib/admin";
import { fetchAdminStats } from "@/lib/admin-stats";
import { getUser } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

const CF_LOGS = "https://dash.cloudflare.com/?to=/:account/workers/services/view/climbing-secret-santa/production/observability/logs";
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—");

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="font-festive text-4xl font-bold">📊 Dashboard</h1>
      <p className="mt-1 text-dim">Who signed up and what they do. Only you can see this page.</p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-fill/60" />}>
        <Stats />
      </Suspense>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 text-3xl font-bold tabular-nums text-ink">{value}</div>
      {note && <div className="mt-0.5 text-xs text-dim">{note}</div>}
    </div>
  );
}

async function Stats() {
  if (!isAdmin(await getUser())) notFound();
  const s = await fetchAdminStats();
  const t = s.totals;
  const max = Math.max(1, ...s.daily.map((d) => d.users));

  return (
    <div className="mt-6 space-y-8">
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Accounts" value={t.accounts} note={`+${t.accounts_7d} in 7 days`} />
        <Tile label="With profile" value={t.profiles} note="Instagram filled in" />
        <Tile label="Active, 7 days" value={t.active_7d} note="signed-in sessions" />
        <Tile label="Groups" value={t.groups} />
        <Tile label="Sessions" value={t.sessions} note={`${t.drawn} drawn`} />
        <Tile label="Session sign-ups" value={t.signups} />
        <Tile label="Photos" value={t.photos} />
        <Tile label="Goat messages" value={t.feedback} />
      </section>

      <section>
        <h2 className="text-lg font-bold">New accounts, last 14 days</h2>
        <div className="mt-3 flex h-28 items-end gap-1 rounded-2xl border border-line bg-surface p-3" role="img" aria-label="New accounts per day">
          {s.daily.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 items-end" title={`${d.day}: ${d.users}`}>
              <div className="w-full rounded-t bg-brand" style={{ height: `${(d.users / max) * 100}%`, minHeight: d.users ? 4 : 1, opacity: d.users ? 1 : 0.25 }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted">
          <span>{s.daily[0]?.day}</span>
          <span>today</span>
        </div>
        <p className="mt-1 text-xs text-dim">
          Also: {t.questions} anonymous questions · {t.claims} wishlist claims · {t.guesses} Santa guesses · {t.gift_ideas} gift ideas shown
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">People ({s.users.length})</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-muted">
              <tr><th className="p-3">Name</th><th className="p-3">Instagram</th><th className="p-3">Email</th><th className="p-3">Joined</th><th className="p-3">Last seen</th></tr>
            </thead>
            <tbody>
              {s.users.map((u) => (
                <tr key={u.email} className="border-t border-line">
                  <td className="p-3 text-ink">{u.name}</td>
                  <td className="p-3">{u.instagram ? `@${u.instagram}` : <span className="text-muted">no profile</span>}</td>
                  <td className="p-3 text-dim">{u.email}</td>
                  <td className="p-3 whitespace-nowrap text-dim">{fmt(u.joined)}</td>
                  <td className="p-3 whitespace-nowrap text-dim">{fmt(u.lastSeen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">Groups ({s.groups.length})</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-muted">
              <tr><th className="p-3">Group</th><th className="p-3">Organizer</th><th className="p-3">Sessions</th><th className="p-3">People</th><th className="p-3">Drawn</th><th className="p-3">Created</th></tr>
            </thead>
            <tbody>
              {s.groups.map((g) => (
                <tr key={g.inviteCode} className="border-t border-line">
                  <td className="p-3"><Link href={`/s/${g.inviteCode}`} className="font-semibold text-ink hover:underline">{g.name}</Link></td>
                  <td className="p-3 text-dim">{g.organizer}</td>
                  <td className="p-3 tabular-nums">{g.sessions}</td>
                  <td className="p-3 tabular-nums">{g.people}</td>
                  <td className="p-3 tabular-nums">{g.drawn}</td>
                  <td className="p-3 whitespace-nowrap text-dim">{fmt(g.created)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4 text-sm">
        <h2 className="text-lg font-bold">Logs</h2>
        <p className="mt-1 text-dim">Errors and requests from the live site are kept by Cloudflare.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-dim">
          <li><a href={CF_LOGS} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">Open the logs in Cloudflare ↗</a></li>
          <li><Link href="/feedback" className="font-semibold text-ink hover:underline">🐐 Goat inbox</Link>: bugs and ideas people sent</li>
        </ul>
      </section>
    </div>
  );
}
