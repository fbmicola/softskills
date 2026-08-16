import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead, requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { updateStudentSchema } from "@/server/modules/students/students.schema";
import {
  deleteStudent,
  getStudent,
  updateStudent,
} from "@/server/modules/students/students.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string; studentId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupRead(session?.user, id);
    const student = await getStudent(id, studentId);
    return NextResponse.json(student);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupWrite(session?.user, id);
    const body = await request.json();
    const parsed = updateStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const student = await updateStudent(id, studentId, parsed.data);
    return NextResponse.json(student);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupWrite(session?.user, id);
    await deleteStudent(id, studentId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
