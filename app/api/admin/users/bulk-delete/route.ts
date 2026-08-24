import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { bulkDeleteUsersSchema } from "@/server/modules/users/users.schema";
import { bulkDeleteUsers } from "@/server/modules/users/users.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    const user = requireAdmin(session?.user);
    const body = await request.json();
    const parsed = bulkDeleteUsersSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const result = await bulkDeleteUsers(parsed.data, user.userId);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return errorToResponse(error);
  }
}
