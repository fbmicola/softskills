"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { GroupNavItem } from "./nav-items";
import { SidebarContent } from "./sidebar-content";

interface MobileNavProps {
  isAdmin: boolean;
  userName: string;
  userImage?: string | null;
  myGroups: GroupNavItem[];
}

/**
 * Mobile-only top bar with a hamburger button that opens the sidebar as an
 * off-canvas drawer. Hidden at `md`+ where the static sidebar is shown.
 */
export function MobileNav({ isAdmin, userName, userImage, myGroups }: MobileNavProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 border-b border-border bg-surface p-2 md:hidden">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="Obrir menú"
      >
        <Menu className="size-5" />
      </Button>
      <span className="text-sm font-medium">Gestor de capacitats clau</span>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 bg-sidebar p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Menú</SheetTitle>
          </SheetHeader>
          <SidebarContent
            isAdmin={isAdmin}
            collapsed={false}
            userName={userName}
            userImage={userImage}
            myGroups={myGroups}
            onNavigate={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
