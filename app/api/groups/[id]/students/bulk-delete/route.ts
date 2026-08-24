import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { bulkDeleteStudentsSchema } from "@/server/modules/students/students.schema";
import { bulkDeleteStudents } from "@/server/modules/students/students.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const body = await request.json();
    const parsed = bulkDeleteStudentsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    await bulkDeleteStudents(id, parsed.data);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
