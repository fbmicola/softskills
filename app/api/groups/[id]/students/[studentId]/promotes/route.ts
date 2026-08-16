import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { setStudentPromotes } from "@/server/modules/students/students.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

const promotesSchema = z.object({ promotes: z.boolean() });

type Params = { params: Promise<{ id: string; studentId: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupWrite(session?.user, id);
    const body = await request.json();
    const parsed = promotesSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    await setStudentPromotes(id, studentId, parsed.data.promotes);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
