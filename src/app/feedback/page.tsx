import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteFeedbackAction } from "@/app/feedback-actions";
import { isAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth/server";
import { fetchFeedback, type FeedbackKind } from "@/lib/db";

export const metadata: Metadata = { title: "Goat inbox" };

const LABELS: Record<FeedbackKind, string> = {
  bug: "🐞 Bug",
  idea: "💡 Idea",
  message: "💬 Message",
  agent: "🤖 Connect an agent",
};

export default function FeedbackPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-festive text-4xl font-bold">🐐 Goat inbox</h1>
      <p className="mt-1 text-dim">Bugs, ideas and messages people sent through the goat. Only you can see this page.</p>
      <Suspense fallback={<div className="mt-6 h-64 animate-pulse rounded-2xl bg-fill/60" />}>
        <Inbox />
      </Suspense>
    </div>
  );
}

async function Inbox() {
  if (!isAdmin(await getUser())) notFound();
  const items = await fetchFeedback();
  if (items.length === 0) return <p className="mt-6 rounded-2xl border border-line bg-surface p-5 text-dim">Nothing yet. The goat is listening.</p>;

  return (
    <ul className="mt-6 space-y-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-2xl border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="rounded-full bg-fill px-2 py-0.5 font-semibold text-ink">{LABELS[item.kind]}</span>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</time>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-ink">{item.message}</p>
          <p className="mt-2 text-xs text-muted">
            From {item.userName || "someone signed out"}
            {item.userEmail && ` · ${item.userEmail}`}
            {item.contact && ` · reply to: ${item.contact}`}
            {" · on "}
            <code>{item.page}</code>
          </p>
          <form action={deleteFeedbackAction.bind(null, item.id)} className="mt-2">
            <button type="submit" className="text-xs font-semibold text-dim hover:text-danger hover:underline">
              Delete
            </button>
          </form>
        </li>
      ))}
    </ul>
  );
}
