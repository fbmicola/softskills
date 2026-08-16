import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { createUserSchema } from "@/server/modules/users/users.schema";
import { createUser, listUsers } from "@/server/modules/users/users.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const users = await listUsers();
    return NextResponse.json(users);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const user = await createUser(parsed.data);
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
