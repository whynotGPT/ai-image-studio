import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret, maskSecret } from "@/lib/crypto";
import { getProvider } from "@/lib/providers";

const createSchema = z.object({
  provider: z.string().min(1),
  label: z.string().min(1).max(60),
  apiKey: z.string().min(8),
  baseUrl: z.string().url().optional().or(z.literal("")).optional(),
});

export async function GET() {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const keys = await prisma.apiKey.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({
    keys: keys.map((k) => ({
      id: k.id,
      provider: k.provider,
      label: k.label,
      baseUrl: k.baseUrl,
      isActive: k.isActive,
      createdAt: k.createdAt,
      masked: maskSecret(k.encryptedKey),
    })),
  });
}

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
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }
  const { provider, label, apiKey, baseUrl } = parsed.data;
  if (!getProvider(provider)) {
    return NextResponse.json(
      { error: `未知的服务商: ${provider}` },
      { status: 400 },
    );
  }
  const created = await prisma.apiKey.create({
    data: {
      userId,
      provider,
      label,
      encryptedKey: encryptSecret(apiKey),
      baseUrl: baseUrl || null,
    },
  });
  return NextResponse.json({
    key: {
      id: created.id,
      provider: created.provider,
      label: created.label,
      baseUrl: created.baseUrl,
      isActive: created.isActive,
      createdAt: created.createdAt,
    },
  });
}
