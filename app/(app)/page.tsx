import { getServerSession } from "next-auth";
import { authOptions } from "@/server/modules/auth/next-auth.config";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user.isAdmin ?? false;

  return (
    <div>
      <h1 className="text-lg font-medium">Tauler</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {isAdmin
          ? "Benvingut/da. Aquí veuràs un resum de tutors i grups."
          : "Benvingut/da. Aquí veuràs un resum dels teus grups."}
      </p>
    </div>
  );
}
