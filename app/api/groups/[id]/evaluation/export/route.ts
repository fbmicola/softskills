import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { exportEvaluationXlsx } from "@/server/modules/evaluation-export/evaluation-export.service";
import { errorToResponse } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupRead(session?.user, id);
    const { buffer, filename } = await exportEvaluationXlsx(id);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
