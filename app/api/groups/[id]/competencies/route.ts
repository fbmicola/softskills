import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead, requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { groupCompetencySetSchema } from "@/server/modules/competencies/competencies.schema";
import { getGroupSet, saveGroupSet } from "@/server/modules/competencies/competencies.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupRead(session?.user, id);
    const set = await getGroupSet(id);
    return NextResponse.json(set);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const body = await request.json();
    const parsed = groupCompetencySetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    await saveGroupSet(id, parsed.data);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
