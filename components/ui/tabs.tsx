"use client";

import { type ReactNode, useId, useState } from "react";

export interface TabDef {
  key: string;
  label: string;
}

interface TabsProps {
  tabs: TabDef[];
  /** Key of the tab active on first render. */
  defaultTab: string;
  /** Renders the panel content for the active tab key. */
  children: (activeTab: string) => ReactNode;
}

/**
 * Minimal tokenized, accessible tab set: a full-width tablist of `role="tab"`
 * buttons (accent underline for the active tab) over a single `role="tabpanel"`
 * that renders the active tab's content. Styling is token-driven (no hardcoded
 * colours); the active tab is tracked as ephemeral client state.
 */
export function Tabs({ tabs, defaultTab, children }: TabsProps) {
  const [active, setActive] = useState(defaultTab);
  const baseId = useId();

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" className="flex w-full border-b border-border">
        {tabs.map((tab) => {
          const selected = tab.key === active;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.key}`}
              onClick={() => setActive(tab.key)}
              className={`-mb-px flex-1 border-b-2 px-3 py-2 text-sm transition-colors ${
                selected
                  ? "border-accent font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${baseId}-panel-${active}`}
        aria-labelledby={`${baseId}-tab-${active}`}
      >
        {children(active)}
      </div>
    </div>
  );
}
