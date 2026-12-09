import React from "react";

const STATUS_STYLES: Record<
  string,
  { bg: string; text: string; dot: string }
> = {
  Active: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-600" },
  Paid: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-600" },
  Succeeded: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-600" },
  Enabled: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-600" },
  Paused: { bg: "bg-amber-50", text: "text-amber-800", dot: "bg-amber-500" },
  Pending: { bg: "bg-amber-50", text: "text-amber-800", dot: "bg-amber-500" },
  Draft: { bg: "bg-slate-100", text: "text-slate-700", dot: "bg-slate-400" },
  Inactive: { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-400" },
  Disabled: { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-400" },
  Cancelled: { bg: "bg-slate-100", text: "text-slate-600", dot: "bg-slate-500" },
  "Past Due": { bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-600" },
  Overdue: { bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-600" },
  Failed: { bg: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-600" },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] || {
    bg: "bg-slate-100",
    text: "text-slate-700",
    dot: "bg-slate-500",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${style.bg} ${style.text}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {status}
    </span>
  );
}
