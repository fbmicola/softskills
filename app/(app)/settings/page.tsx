import { getServerSession } from "next-auth";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import {
  getIdleTimeoutMinutes,
  getInstituteLogo,
} from "@/server/modules/settings/settings.service";
import { getOrCreatePreferences } from "@/server/modules/user-preferences/user-preferences.service";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user.isAdmin ?? false;

  const [preferences, idleTimeoutMinutes, logo] = await Promise.all([
    getOrCreatePreferences(session?.user.userId ?? ""),
    isAdmin ? getIdleTimeoutMinutes() : Promise.resolve(undefined),
    isAdmin ? getInstituteLogo() : Promise.resolve(undefined),
  ]);

  return (
    <div>
      <h1 className="text-lg font-medium">Configuració</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Personalitza l&apos;aparença de l&apos;aplicació.
      </p>
      <SettingsForm
        initialAccentColor={preferences.accentColor}
        initialDensity={preferences.density}
        initialFeedbackSalutation={preferences.feedbackSalutation}
        initialFeedbackIntro={preferences.feedbackIntro}
        initialFeedbackClosing={preferences.feedbackClosing}
        isAdmin={isAdmin}
        initialIdleTimeoutMinutes={idleTimeoutMinutes}
        initialHasLogo={logo !== undefined ? logo !== null : undefined}
      />
    </div>
  );
}
