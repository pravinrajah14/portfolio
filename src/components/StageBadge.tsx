import { STAGES, type Stage } from "@/lib/blog";

export default function StageBadge({ stage, draft }: { stage: Stage; draft?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-xs font-mono px-2 py-0.5 rounded border border-black/10 text-neutral-500">
        {STAGES[stage].label}
      </span>
      {draft && (
        <span className="text-xs font-mono px-2 py-0.5 rounded border border-amber-500/40 text-amber-700">
          draft
        </span>
      )}
    </span>
  );
}
