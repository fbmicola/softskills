import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { listObserverCandidates } from "@/server/modules/groups/groups.service";
import { errorToResponse } from "@/server/shared/http-errors";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const candidates = await listObserverCandidates(id);
    return NextResponse.json(candidates);
  } catch (error) {
    return errorToResponse(error);
  }
}
