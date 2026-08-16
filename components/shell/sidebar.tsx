"use client";

import { useState } from "react";
import type { GroupNavItem } from "./nav-items";
import { SidebarContent } from "./sidebar-content";

interface SidebarProps {
  isAdmin: boolean;
  initialCollapsed: boolean;
  userName: string;
  userImage?: string | null;
  myGroups: GroupNavItem[];
}

/**
 * The static desktop sidebar. Hidden below `md` (the mobile drawer takes over
 * there); on `md`+ it is the collapsible sidebar whose state persists per user.
 */
export function Sidebar({
  isAdmin,
  initialCollapsed,
  userName,
  userImage,
  myGroups,
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  async function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);

    await fetch("/api/user-preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sidebarCollapsed: next }),
    });
  }

  return (
    <aside
      data-collapsed={collapsed}
      className="hidden h-screen shrink-0 flex-col border-r border-border bg-sidebar md:flex"
      style={{
        width: collapsed ? "var(--sidebar-width-collapsed)" : "var(--sidebar-width-expanded)",
      }}
    >
      <SidebarContent
        isAdmin={isAdmin}
        collapsed={collapsed}
        userName={userName}
        userImage={userImage}
        myGroups={myGroups}
        onToggleCollapsed={toggleCollapsed}
      />
    </aside>
  );
}
