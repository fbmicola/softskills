import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  Settings,
  Users,
  UsersRound,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Tauler", icon: LayoutDashboard },
  { href: "/admin/users", label: "Usuaris", icon: Users },
  { href: "/admin/groups", label: "Grups", icon: UsersRound },
  { href: "/admin/studies", label: "Estudis", icon: BookOpen },
  { href: "/admin/competencies", label: "Capacitats", icon: GraduationCap },
];

const MEMBER_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Tauler", icon: LayoutDashboard },
];

/** A single group in the user's own "els meus grups" navigation section. */
export interface GroupNavItem {
  id: string;
  name: string;
}

export function getNavItemsForUser(isAdmin: boolean): NavItem[] {
  return isAdmin ? ADMIN_NAV_ITEMS : MEMBER_NAV_ITEMS;
}

export const SETTINGS_NAV_ITEM: NavItem = {
  href: "/settings",
  label: "Configuració",
  icon: Settings,
};
