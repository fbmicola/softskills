import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { updateGroupSchema } from "@/server/modules/groups/groups.schema";
import { deleteGroup, updateGroup } from "@/server/modules/groups/groups.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    const body = await request.json();
    const parsed = updateGroupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const group = await updateGroup(id, parsed.data);
    return NextResponse.json(group);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    await deleteGroup(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
