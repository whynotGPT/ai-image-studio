import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const logs = await prisma.generationLog.findMany({
    where: { userId, status: "succeeded" },
    select: {
      id: true,
      provider: true,
      model: true,
      count: true,
      costUsd: true,
      costCny: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const totalUsd = logs.reduce((acc, l) => acc + l.costUsd, 0);
  const totalCny = logs.reduce((acc, l) => acc + l.costCny, 0);
  const totalImages = logs.reduce((acc, l) => acc + l.count, 0);

  const byProvider = new Map<
    string,
    { provider: string; costUsd: number; costCny: number; images: number; calls: number }
  >();
  for (const l of logs) {
    const cur = byProvider.get(l.provider) ?? {
      provider: l.provider,
      costUsd: 0,
      costCny: 0,
      images: 0,
      calls: 0,
    };
    cur.costUsd += l.costUsd;
    cur.costCny += l.costCny;
    cur.images += l.count;
    cur.calls += 1;
    byProvider.set(l.provider, cur);
  }

  const byModel = new Map<
    string,
    {
      provider: string;
      model: string;
      costUsd: number;
      costCny: number;
      images: number;
      calls: number;
    }
  >();
  for (const l of logs) {
    const k = `${l.provider}/${l.model}`;
    const cur = byModel.get(k) ?? {
      provider: l.provider,
      model: l.model,
      costUsd: 0,
      costCny: 0,
      images: 0,
      calls: 0,
    };
    cur.costUsd += l.costUsd;
    cur.costCny += l.costCny;
    cur.images += l.count;
    cur.calls += 1;
    byModel.set(k, cur);
  }

  const byMonth = new Map<
    string,
    { month: string; costUsd: number; costCny: number; images: number; calls: number }
  >();
  for (const l of logs) {
    const month = `${l.createdAt.getUTCFullYear()}-${String(l.createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
    const cur = byMonth.get(month) ?? {
      month,
      costUsd: 0,
      costCny: 0,
      images: 0,
      calls: 0,
    };
    cur.costUsd += l.costUsd;
    cur.costCny += l.costCny;
    cur.images += l.count;
    cur.calls += 1;
    byMonth.set(month, cur);
  }

  const byDay = new Map<
    string,
    { day: string; costUsd: number; costCny: number; images: number; calls: number }
  >();
  const now = new Date();
  const thirty = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  for (let i = 0; i < 30; i++) {
    const d = new Date(thirty.getTime() + i * 24 * 60 * 60 * 1000);
    const day = d.toISOString().slice(0, 10);
    byDay.set(day, { day, costUsd: 0, costCny: 0, images: 0, calls: 0 });
  }
  for (const l of logs) {
    const day = l.createdAt.toISOString().slice(0, 10);
    if (!byDay.has(day)) continue;
    const cur = byDay.get(day)!;
    cur.costUsd += l.costUsd;
    cur.costCny += l.costCny;
    cur.images += l.count;
    cur.calls += 1;
  }

  return NextResponse.json({
    totals: { totalUsd, totalCny, totalImages, totalCalls: logs.length },
    byProvider: Array.from(byProvider.values()).sort(
      (a, b) => b.costUsd - a.costUsd,
    ),
    byModel: Array.from(byModel.values()).sort(
      (a, b) => b.costUsd - a.costUsd,
    ),
    byMonth: Array.from(byMonth.values()).sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
    byDay: Array.from(byDay.values()),
  });
}
