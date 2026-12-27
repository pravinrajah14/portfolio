"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { refreshReadme, renderReadme, type RenderedReadme } from "@/lib/readme";

type SyncState = "snapshot" | "checking" | "current" | "unavailable";
const CHECK_INTERVAL_MS = 5 * 60 * 1000;

export default function LiveReadme({ initial, narrativeCommit, children }: { initial: RenderedReadme; narrativeCommit: string; children: ReactNode }) {
  const [current, setCurrent] = useState(initial);
  const latest = useRef(initial);
  const active = useRef<AbortController | null>(null);
  const [state, setState] = useState<SyncState>("snapshot");
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const date = new Date(current.updatedAt);
  const dateText = new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  }).format(date);

  const check = useCallback(async () => {
    if (!initial.repository || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState("checking");
    const timer = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const before = latest.current;
      const next = await refreshReadme(before, controller.signal);
      const html = next.commit === before.commit ? before.html : await renderReadme(next);
      if (controller.signal.aborted) throw new Error("README refresh aborted");
      latest.current = { ...next, html };
      setCurrent(latest.current);
      setCheckedAt(new Date().toISOString());
      setState("current");
    } catch {
      // The last successful snapshot remains visible, explicitly marked.
      if (active.current === controller) setState("unavailable");
    } finally {
      window.clearTimeout(timer);
      if (active.current === controller) active.current = null;
    }
  }, [initial.repository]);

  useEffect(() => {
    if (!initial.repository) return;
    void check();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void check();
    }, CHECK_INTERVAL_MS);
    return () => {
      active.current?.abort();
      active.current = null;
      window.clearInterval(interval);
    };
  }, [check, initial.repository]);

  return (
    <>
      <section aria-label="README synchronization" className="mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-y border-black/10 py-4 mb-8">
        <div>
          <h2 className="font-display font-semibold text-lg text-black">Repository status</h2>
          <p className="text-sm text-neutral-600 mt-1">
            {current.commit ? "README last updated: " : "Draft prepared: "}<time dateTime={current.updatedAt}>{dateText}</time>
            {!!current.commit && <>{" · "}<code className="text-xs">{current.commit.slice(0, 7)}</code></>}
          </p>
          <p role="status" className="text-xs text-neutral-500 mt-1">
            {!initial.repository ? "Local snapshot · repository not yet public"
              : state === "checking" ? "Checking GitHub for updates…"
              : state === "current" ? "Synced with GitHub"
              : state === "unavailable" ? (current.commit ? "GitHub unavailable · showing last available README" : "No published README available · showing draft")
              : current.commit ? "Saved README snapshot" : "Unpublished README draft"}
            {state === "current" && checkedAt && <span> · Checked {new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(checkedAt))} UTC</span>}
          </p>
        </div>
        {initial.repository && (
          <div className="flex items-center gap-4 text-sm">
            <a href={current.commit ? `https://github.com/${initial.repository}/blob/${current.commit}/README.md` : `https://github.com/${initial.repository}`}
              target="_blank" rel="noreferrer" className="inline-flex gap-1 items-center text-neutral-600 hover:text-black">
              View source <ArrowUpRight size={14} />
            </a>
            <button type="button" onClick={() => void check()} disabled={state === "checking"}
              className="inline-flex items-center gap-1.5 rounded border border-black/15 px-2.5 py-1.5 text-neutral-600 hover:text-black disabled:opacity-50">
              <RefreshCw size={14} className={state === "checking" ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        )}
      </div>
        {narrativeCommit && current.commit !== narrativeCommit && (
          <p role="status" className="text-sm rounded border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
            The README differs from the case study’s source revision. The full README below reflects the latest available repository content; the narrative remains pinned to its stated evidence date.
          </p>
        )}
      </section>
      {children}
      <section id="live-readme" aria-labelledby="readme-heading" className="pb-16 scroll-mt-24 border-t border-black/10 pt-8">
        <h2 id="readme-heading" className="font-display font-semibold text-2xl text-black mb-3">Full project README</h2>
        <p className="text-sm text-neutral-600 mb-6">{current.commit ? <>Repository source at commit <code>{current.commit.slice(0, 7)}</code>.</> : "Draft from the staged repository. This section will update after the first public README is available."}</p>
        <div className="prose prose-neutral max-w-none break-words prose-headings:font-display prose-headings:tracking-tight prose-a:underline-offset-4 prose-img:rounded-lg prose-pre:overflow-x-auto prose-table:text-sm overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: current.html }} />
      </section>
    </>
  );
}
