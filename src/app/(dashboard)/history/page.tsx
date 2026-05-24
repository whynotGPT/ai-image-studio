import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HistoryClient } from "@/components/history/history-client";

export default async function HistoryPage() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;

  const logs = await prisma.generationLog.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div>
      <header className="border-b border-zinc-200 px-6 py-5 dark:border-zinc-800">
        <h1 className="text-xl font-semibold">历史记录</h1>
        <p className="mt-1 text-sm text-zinc-500">
          查看最近的生成请求、成功的图像与失败原因。
        </p>
      </header>
      <HistoryClient
        initial={logs.map((l) => ({
          id: l.id,
          provider: l.provider,
          model: l.model,
          prompt: l.prompt,
          size: l.size,
          count: l.count,
          status: l.status,
          errorMessage: l.errorMessage,
          imageUrls: JSON.parse(l.imageUrls) as string[],
          latencyMs: l.latencyMs,
          costUsd: l.costUsd,
          costCny: l.costCny,
          currency: (l.currency as "USD" | "CNY") ?? "USD",
          createdAt: l.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
