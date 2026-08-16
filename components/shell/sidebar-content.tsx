"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen, UsersRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { SETTINGS_NAV_ITEM, getNavItemsForUser, type GroupNavItem } from "./nav-items";

interface SidebarContentProps {
  isAdmin: boolean;
  /** Icon-only when true (desktop collapsed state). Mobile passes false. */
  collapsed: boolean;
  userName: string;
  userImage?: string | null;
  /** The user's own groups (tutor ∪ observer) for the "els meus grups" list. */
  myGroups: GroupNavItem[];
  /** Desktop-only collapse toggle; omit to hide the toggle (mobile drawer). */
  onToggleCollapsed?: () => void;
  /** Called when a nav item is activated (e.g. to close the mobile drawer). */
  onNavigate?: () => void;
}

/**
 * The inner content of the app shell sidebar (collapse toggle, nav, account
 * section). Shared by the static desktop `<aside>` and the mobile `Sheet`
 * drawer so there is a single source of truth for the shell navigation.
 */
export function SidebarContent({
  isAdmin,
  collapsed,
  userName,
  userImage,
  myGroups,
  onToggleCollapsed,
  onNavigate,
}: SidebarContentProps) {
  const navItems = getNavItemsForUser(isAdmin);
  const pathname = usePathname();

  /** Exact match for the root route, prefix match for nested detail routes. */
  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  /**
   * Active items get a left accent-coloured indicator bar plus a subtle
   * accent wash; non-active items keep the existing neutral hover state so
   * the two states stay visually distinct.
   */
  function navLinkClassName(active: boolean): string {
    const base = "flex items-center gap-2 rounded-radius border-l-2 px-2 py-2 text-sm";
    return active
      ? `${base} border-accent bg-sidebar-active-wash text-sidebar-foreground`
      : `${base} border-transparent hover:bg-sidebar-accent hover:text-sidebar-accent-foreground`;
  }

  return (
    <div className="flex h-full flex-col text-sidebar-foreground">
      {onToggleCollapsed && (
        <div className="flex items-center justify-between p-2">
          <Button variant="ghost" size="icon" onClick={onToggleCollapsed} aria-label="Plegar menú">
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </Button>
        </div>
      )}

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-2">
        {navItems.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={navLinkClassName(active)}
            >
              <item.icon className="size-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}

        {myGroups.length > 0 && (
          <>
            {!collapsed && (
              <p className="px-2 pb-1 pt-4 text-xs text-sidebar-foreground/60">Els meus grups</p>
            )}
            {myGroups.map((group) => {
              const href = `/groups/${group.id}`;
              const active = isActive(href);
              return (
                <Link
                  key={group.id}
                  href={href}
                  onClick={onNavigate}
                  title={group.name}
                  aria-current={active ? "page" : undefined}
                  className={navLinkClassName(active)}
                >
                  <UsersRound className="size-4 shrink-0" />
                  {!collapsed && <span className="truncate">{group.name}</span>}
                </Link>
              );
            })}
          </>
        )}
      </nav>

      <div className="flex flex-col gap-1 border-t border-sidebar-border p-2">
        <div
          className={`flex items-center gap-2 py-2 ${collapsed ? "justify-center px-0" : "px-2"}`}
        >
          <Avatar className="size-8">
            <AvatarImage src={userImage ?? undefined} alt={userName} />
            <AvatarFallback>{userName.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          {!collapsed && <span className="truncate text-sm">{userName}</span>}
        </div>

        <Link
          href={SETTINGS_NAV_ITEM.href}
          onClick={onNavigate}
          aria-current={isActive(SETTINGS_NAV_ITEM.href) ? "page" : undefined}
          className={`flex items-center gap-2 rounded-radius border-l-2 py-2 text-sm ${
            isActive(SETTINGS_NAV_ITEM.href)
              ? "border-accent bg-sidebar-active-wash text-sidebar-foreground"
              : "border-transparent hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          } ${collapsed ? "justify-center px-0" : "px-2"}`}
        >
          <SETTINGS_NAV_ITEM.icon className="size-4 shrink-0" />
          {!collapsed && <span>{SETTINGS_NAV_ITEM.label}</span>}
        </Link>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className={`flex items-center gap-2 rounded-radius py-2 text-sm hover:bg-sidebar-accent hover:text-sidebar-accent-foreground ${collapsed ? "justify-center px-0" : "px-2 text-left"}`}
        >
          <LogOut className="size-4 shrink-0" />
          {!collapsed && <span>Tancar sessió</span>}
        </button>
      </div>
    </div>
  );
}
