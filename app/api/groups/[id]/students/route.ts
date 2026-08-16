import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead, requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { createStudentSchema } from "@/server/modules/students/students.schema";
import { createStudent, getStudents } from "@/server/modules/students/students.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupRead(session?.user, id);
    const students = await getStudents(id);
    return NextResponse.json(students);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const body = await request.json();
    const parsed = createStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const student = await createStudent(id, parsed.data);
    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
