import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  label: z.string().min(1).max(60).optional(),
  isActive: z.boolean().optional(),
  baseUrl: z.string().url().optional().or(z.literal("")).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: RouteContext) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const owned = await prisma.apiKey.findFirst({ where: { id, userId } });
  if (!owned) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }
  const updated = await prisma.apiKey.update({
    where: { id },
    data: {
      label: parsed.data.label ?? undefined,
      isActive: parsed.data.isActive ?? undefined,
      baseUrl: parsed.data.baseUrl === undefined ? undefined : parsed.data.baseUrl || null,
    },
  });
  return NextResponse.json({
    key: {
      id: updated.id,
      provider: updated.provider,
      label: updated.label,
      baseUrl: updated.baseUrl,
      isActive: updated.isActive,
    },
  });
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const owned = await prisma.apiKey.findFirst({ where: { id, userId } });
  if (!owned) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  await prisma.apiKey.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
