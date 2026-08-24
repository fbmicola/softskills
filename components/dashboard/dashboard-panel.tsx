import type { ReactNode } from "react";

interface DashboardPanelProps {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

/** Shared tokenized card wrapper for every dashboard widget (chart, list, feed). */
export function DashboardPanel({ title, action, children }: DashboardPanelProps) {
  return (
    <div className="flex flex-col gap-3 rounded-radius-lg border border-border bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-text">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}
