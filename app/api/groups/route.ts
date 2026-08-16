import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { createGroupSchema } from "@/server/modules/groups/groups.schema";
import { createGroup, listGroups } from "@/server/modules/groups/groups.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const groups = await listGroups();
    return NextResponse.json(groups);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  try {
    requireAdmin(session?.user);
    const body = await request.json();
    const parsed = createGroupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    const group = await createGroup(parsed.data);
    return NextResponse.json(group, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
