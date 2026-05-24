import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const take = Math.min(Number(url.searchParams.get("take") ?? "50"), 200);
  const status = url.searchParams.get("status") ?? undefined;
  const provider = url.searchParams.get("provider") ?? undefined;

  const logs = await prisma.generationLog.findMany({
    where: {
      userId,
      status: status || undefined,
      provider: provider || undefined,
    },
    orderBy: { createdAt: "desc" },
    take,
  });

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      provider: l.provider,
      model: l.model,
      prompt: l.prompt,
      negativePrompt: l.negativePrompt,
      size: l.size,
      count: l.count,
      status: l.status,
      errorMessage: l.errorMessage,
      imageUrls: JSON.parse(l.imageUrls) as string[],
      latencyMs: l.latencyMs,
      costUsd: l.costUsd,
      costCny: l.costCny,
      currency: l.currency,
      createdAt: l.createdAt,
    })),
  });
}
