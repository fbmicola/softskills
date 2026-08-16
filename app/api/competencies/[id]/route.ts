import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { updateCompetencySchema } from "@/server/modules/competencies/competencies.schema";
import {
  deleteCompetency,
  updateCompetency,
} from "@/server/modules/competencies/competencies.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    const body = await request.json();
    const parsed = updateCompetencySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const competency = await updateCompetency(id, parsed.data);
    return NextResponse.json(competency);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    await deleteCompetency(id);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
