import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { importStudents } from "@/server/modules/student-import/student-import.service";
import { ValidationError } from "@/server/shared/errors";
import { errorToResponse } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new ValidationError("Cal adjuntar un fitxer.");
    }

    const html = await file.text();
    const summary = await importStudents(id, html);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return errorToResponse(error);
  }
}
