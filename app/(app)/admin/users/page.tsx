import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { listUsers } from "@/server/modules/users/users.service";
import { UsersAdmin } from "./users-admin";

export default async function AdminUsersPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user.isAdmin) {
    redirect("/");
  }

  const users = await listUsers();

  return (
    <div>
      <h1 className="text-lg font-medium">Usuaris</h1>
      <UsersAdmin users={users} />
    </div>
  );
}
