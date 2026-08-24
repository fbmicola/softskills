import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { moveStudentsSchema } from "@/server/modules/students/students.schema";
import { moveStudentsToGroup } from "@/server/modules/students/students.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const { id } = await params;
    const body = await request.json();
    const parsed = moveStudentsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    await moveStudentsToGroup(id, parsed.data);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
