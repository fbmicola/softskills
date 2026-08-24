import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { listGroups } from "@/server/modules/groups/groups.service";
import { getStudies } from "@/server/modules/studies/studies.service";
import { listUsers } from "@/server/modules/users/users.service";
import { GroupsAdmin } from "./groups-admin";

export default async function AdminGroupsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.isAdmin) {
    redirect("/");
  }

  const [groups, users, studies] = await Promise.all([listGroups(), listUsers(), getStudies()]);

  return (
    <div>
      <h1 className="text-lg font-medium">Grups</h1>
      <GroupsAdmin groups={groups} users={users} studies={studies} />
    </div>
  );
}
