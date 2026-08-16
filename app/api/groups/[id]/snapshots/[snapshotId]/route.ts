import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead, requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { deleteSnapshot, viewSnapshot } from "@/server/modules/snapshots/snapshots.service";
import { errorToResponse } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string; snapshotId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, snapshotId } = await params;
    await requireGroupRead(session?.user, id);
    const view = await viewSnapshot(id, snapshotId);
    return NextResponse.json(view);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, snapshotId } = await params;
    await requireGroupWrite(session?.user, id);
    await deleteSnapshot(id, snapshotId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
