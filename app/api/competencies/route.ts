import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { createCompetencySchema } from "@/server/modules/competencies/competencies.schema";
import {
  createCompetency,
  getCompetencies,
} from "@/server/modules/competencies/competencies.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const competencies = await getCompetencies();
    return NextResponse.json(competencies);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const body = await request.json();
    const parsed = createCompetencySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const competency = await createCompetency(parsed.data);
    return NextResponse.json(competency, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
