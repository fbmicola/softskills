import { createHash } from "node:crypto";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import {
  clearInstituteLogo,
  getInstituteLogo,
  setInstituteLogo,
} from "@/server/modules/settings/settings.service";
import { ValidationError } from "@/server/shared/errors";
import { errorToResponse } from "@/server/shared/http-errors";

// The only unauthenticated read in the settings capability — the login
// screen needs the logo before any session exists. No session lookup at
// all, and only the logo bytes/mime are ever returned here, never any other
// app_settings field.
export async function GET() {
  const logo = await getInstituteLogo();
  if (!logo) {
    return new NextResponse(null, { status: 404 });
  }

  const etag = `"${createHash("sha1").update(logo.bytes).digest("hex")}"`;

  return new NextResponse(new Uint8Array(logo.bytes), {
    status: 200,
    headers: {
      "Content-Type": logo.mime,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=300",
      ETag: etag,
    },
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);

    const form = await request.formData();
    const file = form.get("logo");
    if (!(file instanceof File)) {
      throw new ValidationError("Cal adjuntar una imatge.");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    await setInstituteLogo(bytes);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function DELETE() {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    await clearInstituteLogo();
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
