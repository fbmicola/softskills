import { getServerSession } from "next-auth";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { getOrCreatePreferences } from "@/server/modules/user-preferences/user-preferences.service";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  const preferences = await getOrCreatePreferences(session?.user.userId ?? "");

  return (
    <div>
      <h1 className="text-lg font-medium">Configuració</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Personalitza l&apos;aparença de l&apos;aplicació.
      </p>
      <SettingsForm initialAccentColor={preferences.accentColor} initialDensity={preferences.density} />
    </div>
  );
}
