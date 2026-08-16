import type { GroupNavItem } from "./nav-items";
import { ContentPanel } from "./content-panel";
import { MobileNav } from "./mobile-nav";
import { Sidebar } from "./sidebar";

interface AppShellProps {
  isAdmin: boolean;
  initialSidebarCollapsed: boolean;
  userName: string;
  userImage?: string | null;
  myGroups: GroupNavItem[];
  children: React.ReactNode;
}

export function AppShell({
  isAdmin,
  initialSidebarCollapsed,
  userName,
  userImage,
  myGroups,
  children,
}: AppShellProps) {
  return (
    <div className="flex h-screen">
      <Sidebar
        isAdmin={isAdmin}
        initialCollapsed={initialSidebarCollapsed}
        userName={userName}
        userImage={userImage}
        myGroups={myGroups}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav isAdmin={isAdmin} userName={userName} userImage={userImage} myGroups={myGroups} />
        <ContentPanel>{children}</ContentPanel>
      </div>
    </div>
  );
}
