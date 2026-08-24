import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupRead } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { previewFeedback } from "@/server/modules/feedback/feedback.service";
import { errorToResponse } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupRead(session?.user, id);
    const preview = await previewFeedback(id);
    return NextResponse.json(preview);
  } catch (error) {
    return errorToResponse(error);
  }
}
