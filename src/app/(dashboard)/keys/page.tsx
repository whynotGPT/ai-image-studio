import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PROVIDERS } from "@/lib/providers";
import { maskSecret } from "@/lib/crypto";
import { KeysClient } from "@/components/keys/keys-client";

export default async function KeysPage() {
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
    keyPlaceholder: p.keyPlaceholder,
    baseUrlOptional: p.baseUrlOptional,
    baseUrlPlaceholder: p.baseUrlPlaceholder,
  }));

  return (
    <div>
      <header className="border-b border-zinc-200 px-6 py-5 dark:border-zinc-800">
        <h1 className="text-xl font-semibold">API Keys</h1>
        <p className="mt-1 text-sm text-zinc-500">
          管理你的服务商 API 密钥，统一加密存储并可随时启用/停用。
        </p>
      </header>
      <KeysClient
        providers={providers}
        initialKeys={keys.map((k) => ({
          id: k.id,
          provider: k.provider,
          label: k.label,
          baseUrl: k.baseUrl,
          isActive: k.isActive,
          masked: maskSecret(k.encryptedKey),
          createdAt: k.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
