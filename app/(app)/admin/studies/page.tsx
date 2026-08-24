import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { getStudies } from "@/server/modules/studies/studies.service";
import { StudiesAdmin } from "./studies-admin";

export default async function AdminStudiesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.isAdmin) {
    redirect("/");
  }

  const studies = await getStudies();

  return (
    <div>
      <h1 className="text-lg font-medium">Estudis</h1>
      <StudiesAdmin studies={studies} />
    </div>
  );
}
