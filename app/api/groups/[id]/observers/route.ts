import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { requireGroupWrite } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { addObserverSchema } from "@/server/modules/groups/groups.schema";
import { addObserver, listObservers } from "@/server/modules/groups/groups.service";
import { errorToResponse, zodErrorMessage } from "@/server/shared/http-errors";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const observers = await listObservers(id);
    return NextResponse.json(observers);
  } catch (error) {
    return errorToResponse(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);

  try {
    const { id } = await params;
    await requireGroupWrite(session?.user, id);
    const body = await request.json();
    const parsed = addObserverSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
    }

    await addObserver(id, parsed.data);
    return new NextResponse(null, { status: 201 });
  } catch (error) {
    return errorToResponse(error);
  }
}
