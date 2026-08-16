import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead, requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { createSnapshot, listSnapshots } from "@/server/modules/snapshots/snapshots.service";
import { errorToResponse } from "@/server/shared/http-errors";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupRead(session?.user, id);
    const snapshots = await listSnapshots(id);
    return NextResponse.json(snapshots);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const snapshot = await createSnapshot(id);
    return NextResponse.json(snapshot, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
