import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { importUsers } from "@/server/modules/user-import/user-import.service";
import type { ImportMode } from "@/server/modules/user-import/user-import.types";
import { ValidationError } from "@/server/shared/errors";
import { errorToResponse } from "@/server/shared/http-errors";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new ValidationError("Cal adjuntar un fitxer.");
    }

    const mode = form.get("mode");
    if (mode !== "local" && mode !== "google") {
      throw new ValidationError("Cal indicar el mode d'importació.");
    }

    const text = await file.text();
    const summary = await importUsers(text, mode as ImportMode);
    return NextResponse.json(summary, { status: 200 });
  } catch (error) {
    return errorToResponse(error);
  }
}
