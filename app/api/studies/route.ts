import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { createStudySchema } from "@/server/modules/studies/studies.schema";
import { createStudy, getStudies } from "@/server/modules/studies/studies.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const studies = await getStudies();
    return NextResponse.json(studies);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const body = await request.json();
    const parsed = createStudySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const study = await createStudy(parsed.data);
    return NextResponse.json(study, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
