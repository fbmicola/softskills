import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { requireSelf } from "@/server/modules/user-preferences/user-preferences.guards";
import { userPreferencesUpdateSchema } from "@/server/modules/user-preferences/user-preferences.schema";
import {
  getOrCreatePreferences,
  updateOwnPreferences,
} from "@/server/modules/user-preferences/user-preferences.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    const userId = requireSelf(session?.user);
    const preferences = await getOrCreatePreferences(userId);
    return NextResponse.json(preferences);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    const userId = requireSelf(session?.user);
    const body = await request.json();
    const parsed = userPreferencesUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const preferences = await updateOwnPreferences(userId, parsed.data);
    return NextResponse.json(preferences);
  } catch (error) {
    return errorToResponse(error);
  }
}
