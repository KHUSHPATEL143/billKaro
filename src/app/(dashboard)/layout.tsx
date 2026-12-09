import React, { Suspense } from "react";
import { DashboardSidebarLayout } from "@/components/DashboardSidebarLayout";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="text-xs font-medium text-slate-500">Loading...</div>
        </div>
      }
    >
      <DashboardSidebarLayout>{children}</DashboardSidebarLayout>
    </Suspense>
  );
}
