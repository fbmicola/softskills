import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead, requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import {
  clearStudentPhoto,
  getStudentPhoto,
  setStudentPhoto,
} from "@/server/modules/students/students.service";
import { ValidationError } from "@/server/shared/errors";
import { errorToResponse } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string; studentId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupRead(session?.user, id);
    const photo = await getStudentPhoto(id, studentId);
    return new NextResponse(new Uint8Array(photo.bytes), {
      status: 200,
      headers: {
        "Content-Type": photo.mime,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupWrite(session?.user, id);

    const form = await request.formData();
    const file = form.get("photo");
    if (!(file instanceof File)) {
      throw new ValidationError("Cal adjuntar una imatge.");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    await setStudentPhoto(id, studentId, bytes);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id, studentId } = await params;
    await requireGroupWrite(session?.user, id);
    await clearStudentPhoto(id, studentId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
