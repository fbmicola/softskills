import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { getCompetencies } from "@/server/modules/competencies/competencies.service";
import { CompetenciesAdmin } from "./competencies-admin";

export default async function AdminCompetenciesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.isAdmin) {
    redirect("/");
  }

  const competencies = await getCompetencies();

  return (
    <div>
      <h1 className="text-lg font-medium">Capacitats clau</h1>
      <CompetenciesAdmin competencies={competencies} />
    </div>
  );
}
