import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { getClient, getProvider } from "@/lib/providers";

const schema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
  prompt: z.string().min(1).max(4000),
  negativePrompt: z.string().max(2000).optional(),
  size: z.string().min(1),
  count: z.number().int().min(1).max(8),
  apiKeyId: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }
  const { provider, model, prompt, negativePrompt, size, count, apiKeyId } =
    parsed.data;

  const providerDef = getProvider(provider);
  const client = getClient(provider);
  if (!providerDef || !client) {
    return NextResponse.json({ error: "未知的服务商" }, { status: 400 });
  }
  const modelDef = providerDef.models.find((m) => m.id === model);
  if (!modelDef) {
    return NextResponse.json({ error: "未知的模型" }, { status: 400 });
  }

  const keyRow = await prisma.apiKey.findFirst({
    where: { id: apiKeyId, userId, provider, isActive: true },
  });
  if (!keyRow) {
    return NextResponse.json(
      { error: "API Key 不存在、未激活或与所选服务商不匹配" },
      { status: 400 },
    );
  }

  let apiKey: string;
  try {
    apiKey = decryptSecret(keyRow.encryptedKey);
  } catch {
    return NextResponse.json(
      { error: "无法解密 API Key (ENCRYPTION_KEY 可能已变更)" },
      { status: 500 },
    );
  }

  const params = {
    provider,
    model,
    size,
    count,
    prompt,
    negativePrompt,
  };

  try {
    const result = await client.generate({
      prompt,
      negativePrompt,
      model,
      size,
      count,
      apiKey,
      baseUrl: keyRow.baseUrl ?? undefined,
    });

    const log = await prisma.generationLog.create({
      data: {
        userId,
        apiKeyId: keyRow.id,
        provider,
        model,
        prompt,
        negativePrompt,
        size,
        count,
        status: "succeeded",
        imageUrls: JSON.stringify(result.imageUrls),
        rawParams: JSON.stringify(params),
        latencyMs: result.latencyMs,
        costUsd: result.costUsd,
        costCny: result.costCny,
        currency: result.currency,
      },
    });

    return NextResponse.json({
      log: {
        id: log.id,
        imageUrls: result.imageUrls,
        costUsd: result.costUsd,
        costCny: result.costCny,
        currency: result.currency,
        latencyMs: result.latencyMs,
        createdAt: log.createdAt,
      },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await prisma.generationLog.create({
      data: {
        userId,
        apiKeyId: keyRow.id,
        provider,
        model,
        prompt,
        negativePrompt,
        size,
        count,
        status: "failed",
        errorMessage: message.slice(0, 1000),
        imageUrls: JSON.stringify([]),
        rawParams: JSON.stringify(params),
        costUsd: 0,
        costCny: 0,
        currency: "USD",
      },
    });
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
