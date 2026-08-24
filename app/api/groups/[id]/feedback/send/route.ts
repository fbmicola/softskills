import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { sendFeedbackSchema } from "@/server/modules/feedback/feedback.schema";
import { sendFeedback } from "@/server/modules/feedback/feedback.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    const user = await requireGroupWrite(session?.user, id);
    const body = await request.json().catch(() => ({}));
    const parsed = sendFeedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const result = await sendFeedback(id, user.userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    return errorToResponse(error);
  }
}
