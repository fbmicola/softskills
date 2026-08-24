import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface KpiCardProps {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}

/** A single KPI stat card — tokenized surface/border/radius, no hardcoded values. */
export function KpiCard({ icon: Icon, label, value, detail }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-2 rounded-radius-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </div>
      <div className="text-2xl font-medium text-text">{value}</div>
      {detail && <div className="text-sm text-muted-foreground">{detail}</div>}
    </div>
  );
}

/** Responsive grid: stacks on mobile, fills out at wider breakpoints. */
export function KpiCardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {children}
    </div>
  );
}
