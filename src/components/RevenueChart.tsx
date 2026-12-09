"use client";

import React, { useState } from "react";
import { formatCents } from "@/lib/format";

export interface MonthlyRevenuePoint {
  key: string;
  label: string;
  revenueCents: number;
}

export function RevenueChart({ data }: { data: MonthlyRevenuePoint[] }) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const maxCents = Math.max(...data.map((d) => d.revenueCents), 100);

  return (
    <div className="flex flex-col">
      <div className="flex h-52 items-end gap-3 pt-6">
        {data.map((point) => {
          const pct = Math.max(
            point.revenueCents > 0 ? 6 : 2,
            Math.round((point.revenueCents / maxCents) * 100)
          );
          const isHovered = hoveredKey === point.key;

          return (
            <div
              key={point.key}
              className="group relative flex flex-1 flex-col items-center h-full justify-end"
              onMouseEnter={() => setHoveredKey(point.key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              {isHovered && (
                <div className="absolute -top-1 z-10 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[11px] font-medium text-white shadow-md tabular-nums">
                  {formatCents(point.revenueCents)}
                </div>
              )}
              <div className="flex w-full flex-1 items-end justify-center px-1">
                <div
                  style={{
                    height: `${pct}%`,
                    animationDelay: `${data.indexOf(point) * 45}ms`,
                  }}
                  className={`bk-bar-grow w-full max-w-[42px] rounded-t-md transition-colors duration-200 ${
                    point.revenueCents === 0
                      ? "bg-slate-200"
                      : isHovered
                        ? "bg-teal-700"
                        : "bg-teal-600"
                  }`}
                />
              </div>
              <span className="mt-2.5 text-xs font-medium text-slate-500">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
