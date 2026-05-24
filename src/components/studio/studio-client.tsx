"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { LoaderCircle, Sparkles, Download, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea, Label, Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

interface ProviderModel {
  id: string;
  label: string;
  sizes: string[];
  defaultSize: string;
  supportsBatch: boolean;
  maxBatch: number;
  supportsNegativePrompt: boolean;
  pricing:
    | { kind: "per_image"; amount: number; currency: "USD" | "CNY" }
    | {
        kind: "per_image_by_size";
        table: Record<string, number>;
        currency: "USD" | "CNY";
      };
}

interface ProviderDef {
  id: string;
  name: string;
  description: string;
  docsUrl: string;
  models: ProviderModel[];
}

interface ApiKey {
  id: string;
  provider: string;
  label: string;
  isActive: boolean;
  masked: string;
}

interface GenerationResultLog {
  id: string;
  imageUrls: string[];
  costUsd: number;
  costCny: number;
  currency: "USD" | "CNY";
  latencyMs: number;
  createdAt: string;
}

export function StudioClient({
  providers,
  initialKeys,
}: {
  providers: ProviderDef[];
  initialKeys: ApiKey[];
}) {
  const [keys, setKeys] = useState<ApiKey[]>(initialKeys);
  const [providerId, setProviderId] = useState<string>(() => {
    const k = initialKeys.find((x) => x.isActive);
    return k?.provider ?? providers[0]?.id ?? "";
  });
  const provider = providers.find((p) => p.id === providerId);

  const availableKeys = useMemo(
    () => keys.filter((k) => k.provider === providerId && k.isActive),
    [keys, providerId],
  );

  const [keyIdRaw, setKeyId] = useState<string>("");
  const keyId =
    keyIdRaw && availableKeys.some((k) => k.id === keyIdRaw)
      ? keyIdRaw
      : (availableKeys[0]?.id ?? "");

  const [modelIdRaw, setModelId] = useState<string>("");
  const modelId =
    modelIdRaw && provider?.models.some((m) => m.id === modelIdRaw)
      ? modelIdRaw
      : (provider?.models[0]?.id ?? "");
  const model = provider?.models.find((m) => m.id === modelId);

  const [sizeRaw, setSize] = useState<string>("");
  const size =
    sizeRaw && model?.sizes.includes(sizeRaw)
      ? sizeRaw
      : (model?.defaultSize ?? "");

  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [count, setCount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenerationResultLog | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const estimatedCost = useMemo(() => {
    if (!model) return null;
    let perImage = 0;
    if (model.pricing.kind === "per_image") {
      perImage = model.pricing.amount;
    } else {
      perImage =
        model.pricing.table[size] ?? Object.values(model.pricing.table)[0] ?? 0;
    }
    return { amount: perImage * count, currency: model.pricing.currency };
  }, [model, size, count]);

  async function refreshKeys() {
    const res = await fetch("/api/keys");
    if (res.ok) {
      const json = (await res.json()) as { keys: ApiKey[] };
      setKeys(json.keys);
    }
  }

  async function onGenerate() {
    if (!provider || !model) return;
    if (!keyId) {
      toast.error("请先在“API Keys”中添加该服务商的密钥");
      return;
    }
    if (!prompt.trim()) {
      toast.error("请输入提示词");
      return;
    }
    setLoading(true);
    setLastError(null);
    setResult(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider.id,
          model: model.id,
          size,
          count,
          prompt,
          negativePrompt: model.supportsNegativePrompt
            ? negativePrompt || undefined
            : undefined,
          apiKeyId: keyId,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLastError(json.error ?? `请求失败 (${res.status})`);
        toast.error(json.error ?? `请求失败 (${res.status})`);
        return;
      }
      setResult(json.log as GenerationResultLog);
      toast.success("生成成功，已计入账单。");
      refreshKeys();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setLastError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 px-6 py-6 lg:grid-cols-[420px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-600" />
            生成配置
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>服务商</Label>
            <Select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            {provider && (
              <p className="text-xs text-zinc-500">{provider.description}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>模型</Label>
            <Select
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
            >
              {provider?.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>API Key</Label>
            {availableKeys.length === 0 ? (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                你还没有可用的{provider?.name ?? ""} 密钥，请先到{" "}
                <Link
                  href="/keys"
                  className="font-medium underline underline-offset-2"
                >
                  API Keys
                </Link>{" "}
                添加。
              </div>
            ) : (
              <Select value={keyId} onChange={(e) => setKeyId(e.target.value)}>
                {availableKeys.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label} · {k.masked}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>尺寸 / 比例</Label>
              <Select value={size} onChange={(e) => setSize(e.target.value)}>
                {model?.sizes.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>数量</Label>
              <Input
                type="number"
                min={1}
                max={model?.maxBatch ?? 1}
                value={count}
                disabled={!model?.supportsBatch}
                onChange={(e) =>
                  setCount(Math.max(1, Math.min(model?.maxBatch ?? 1, Number(e.target.value) || 1)))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>提示词 Prompt</Label>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="一只赛博朋克风格的橘猫，霓虹背景，35mm 胶片质感…"
              rows={4}
            />
          </div>

          {model?.supportsNegativePrompt && (
            <div className="space-y-1.5">
              <Label>负面提示词 Negative Prompt</Label>
              <Textarea
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="低质量、模糊、变形…"
                rows={2}
              />
            </div>
          )}

          {estimatedCost && (
            <div className="flex items-center justify-between rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <span className="text-zinc-500">预计费用</span>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {formatCurrency(estimatedCost.amount, estimatedCost.currency)}
              </span>
            </div>
          )}

          <Button
            className="w-full"
            onClick={onGenerate}
            disabled={loading || !keyId || !prompt.trim()}
          >
            {loading ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" /> 正在生成…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" /> 生成
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {lastError && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <CircleAlert className="mt-0.5 h-4 w-4" />
            <div>
              <div className="font-medium">生成失败</div>
              <p className="mt-1 break-words text-xs">{lastError}</p>
            </div>
          </div>
        )}
        {!result && !lastError && !loading && (
          <EmptyState />
        )}
        {loading && <LoadingState />}
        {result && <ResultPanel result={result} />}
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="border-dashed">
      <CardContent className="flex h-96 flex-col items-center justify-center gap-3 py-12 text-center text-zinc-500">
        <Sparkles className="h-10 w-10 text-zinc-300 dark:text-zinc-700" />
        <p className="text-sm">填写左侧表单并点击「生成」开始作图。</p>
        <p className="max-w-sm text-xs text-zinc-400">
          生成图片会出现在这里，同时记录到「历史记录」和「账单」中。
        </p>
      </CardContent>
    </Card>
  );
}

function LoadingState() {
  return (
    <Card>
      <CardContent className="flex h-96 flex-col items-center justify-center gap-3 py-12 text-center text-zinc-500">
        <LoaderCircle className="h-10 w-10 animate-spin text-violet-500" />
        <p className="text-sm">正在请求模型并生成图像，请稍候…</p>
        <p className="text-xs text-zinc-400">
          首次冷启动模型可能需要 10~60 秒。
        </p>
      </CardContent>
    </Card>
  );
}

function ResultPanel({ result }: { result: GenerationResultLog }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>生成结果</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="success">耗时 {(result.latencyMs / 1000).toFixed(1)}s</Badge>
            <Badge>{formatCurrency(result.costUsd, "USD")}</Badge>
            <Badge variant="outline">{formatCurrency(result.costCny, "CNY")}</Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {result.imageUrls.map((url, i) => (
            <div
              key={i}
              className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`生成结果 ${i + 1}`}
                className="aspect-square w-full object-contain"
              />
              <a
                href={url}
                download={`ai-image-${result.id}-${i + 1}.png`}
                className="absolute right-2 top-2 inline-flex h-8 items-center gap-1 rounded-md bg-black/60 px-2 text-xs text-white opacity-0 transition group-hover:opacity-100"
                target="_blank"
                rel="noreferrer"
              >
                <Download className="h-3 w-3" /> 下载
              </a>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
