import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { updateUserSchema } from "@/server/modules/users/users.schema";
import { deleteUser, updateUser } from "@/server/modules/users/users.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const user = await updateUser(id, parsed.data);
    return NextResponse.json(user);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    await deleteUser(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
