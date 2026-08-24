import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { updateSettingsSchema } from "@/server/modules/settings/settings.schema";
import { getIdleTimeoutMinutes, updateIdleTimeoutMinutes } from "@/server/modules/settings/settings.service";
import { UnauthorizedError } from "@/server/shared/errors";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    if (!session?.user) throw new UnauthorizedError();
    const idleTimeoutMinutes = await getIdleTimeoutMinutes();
    return NextResponse.json({ idleTimeoutMinutes });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const settings = await updateIdleTimeoutMinutes(parsed.data);
    return NextResponse.json(settings);
  } catch (error) {
    return errorToResponse(error);
  }
}
