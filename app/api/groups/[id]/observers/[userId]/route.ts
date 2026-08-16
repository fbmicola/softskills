import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { removeObserverFromGroup } from "@/server/modules/groups/groups.service";
import { errorToResponse } from "@/server/shared/http-errors";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; userId: string }> },
) {
  const session = await getServerSession(authOptions);

  try {
    const { id, userId } = await params;
    await requireGroupWrite(session?.user, id);
    await removeObserverFromGroup(id, userId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
