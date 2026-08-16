import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { restoreSnapshot } from "@/server/modules/snapshots/snapshots.service";
import { errorToResponse } from "@/server/shared/http-errors";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string; snapshotId: string }> },
) {
  const session = await getServerSession(authOptions);

  try {
    const { id, snapshotId } = await params;
    await requireGroupWrite(session?.user, id);
    await restoreSnapshot(id, snapshotId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
