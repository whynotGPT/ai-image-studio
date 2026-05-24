import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PROVIDERS } from "@/lib/providers";
import { maskSecret } from "@/lib/crypto";
import { StudioClient } from "@/components/studio/studio-client";

export default async function StudioPage() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;

  const keys = await prisma.apiKey.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  const providers = PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    docsUrl: p.docsUrl,
    models: p.models.map((m) => ({
      id: m.id,
      label: m.label,
      sizes: m.sizes,
      defaultSize: m.defaultSize,
      supportsBatch: m.supportsBatch ?? false,
      maxBatch: m.maxBatch ?? 1,
      supportsNegativePrompt: m.supportsNegativePrompt ?? false,
      pricing: m.pricing,
    })),
  }));

  return (
    <div>
      <header className="border-b border-zinc-200 px-6 py-5 dark:border-zinc-800">
        <h1 className="text-xl font-semibold">AI 作图</h1>
        <p className="mt-1 text-sm text-zinc-500">
          选择服务商和模型，使用自己的 API Key 生成图像。
        </p>
      </header>
      <StudioClient
        providers={providers}
        initialKeys={keys.map((k) => ({
          id: k.id,
          provider: k.provider,
          label: k.label,
          isActive: k.isActive,
          masked: maskSecret(k.encryptedKey),
        }))}
      />
    </div>
  );
}
