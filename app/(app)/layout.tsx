import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { IdleLogoutWatcher } from "@/components/idle-logout-watcher";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { getGroupsForUser } from "@/server/modules/groups/groups.service";
import { getOrCreatePreferences } from "@/server/modules/user-preferences/user-preferences.service";
import { deriveAccentTint } from "@/lib/color";
import { ACCENT_CHAIN_TOKENS } from "@/lib/theme/accent-tokens";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const { isAdmin, userId } = session.user;

  const [preferences, myGroups] = await Promise.all([
    getOrCreatePreferences(userId),
    getGroupsForUser(userId),
  ]);

  const myGroupNavItems = myGroups.map((group) => ({ id: group.id, name: group.name }));

  const accentSubtle = deriveAccentTint(preferences.accentColor, 40);
  const accentMuted = deriveAccentTint(preferences.accentColor, 20);
  const accentStrong = deriveAccentTint(preferences.accentColor, -10);

  return (
    <div
      id="app-shell-root"
      data-density={preferences.density}
      style={
        {
          "--accent": preferences.accentColor,
          "--accent-subtle": accentSubtle,
          "--accent-muted": accentMuted,
          "--accent-strong": accentStrong,
          ...ACCENT_CHAIN_TOKENS,
        } as React.CSSProperties
      }
    >
      <IdleLogoutWatcher />
      <AppShell
        isAdmin={isAdmin}
        initialSidebarCollapsed={preferences.sidebarCollapsed}
        userName={session.user.name ?? (isAdmin ? "Administrador" : "Usuari")}
        userImage={session.user.image}
        myGroups={myGroupNavItems}
      >
        {children}
      </AppShell>
    </div>
  );
}
