import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const ZHIPU_BASE = "https://open.bigmodel.cn/api/paas/v4";

interface ZhipuResp {
  created?: number;
  data?: Array<{ url?: string }>;
  error?: { message?: string };
}

export const zhipuProvider: ProviderDefinition = {
  id: "zhipu",
  name: "智谱 CogView",
  description: "智谱 AI 平台的 CogView 系列图像模型 (cogview-3-plus / cogview-3)。",
  docsUrl: "https://open.bigmodel.cn/dev/api#cogview",
  keyPlaceholder: "your-zhipu-api-key",
  baseUrlOptional: true,
  baseUrlPlaceholder: ZHIPU_BASE,
  models: [
    {
      id: "cogview-3-plus",
      label: "CogView-3-Plus",
      sizes: ["1024x1024", "768x1344", "864x1152", "1344x768", "1152x864"],
      defaultSize: "1024x1024",
      supportsBatch: false,
      maxBatch: 1,
      pricing: { kind: "per_image", amount: 0.06, currency: "CNY" },
    },
    {
      id: "cogview-3",
      label: "CogView-3",
      sizes: ["1024x1024"],
      defaultSize: "1024x1024",
      supportsBatch: false,
      maxBatch: 1,
      pricing: { kind: "per_image", amount: 0.25, currency: "CNY" },
    },
  ],
};

export const zhipuClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = zhipuProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Zhipu model: ${req.model}`);
    const base = (req.baseUrl ?? ZHIPU_BASE).replace(/\/$/, "");

    const urls: string[] = [];
    const start = Date.now();
    const count = Math.max(1, req.count);
    const all: ZhipuResp[] = [];
    for (let i = 0; i < count; i++) {
      const res = await fetch(`${base}/images/generations`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${req.apiKey}`,
        },
        body: JSON.stringify({
          model: req.model,
          prompt: req.prompt,
          size: req.size,
        }),
      });
      const json = (await res.json()) as ZhipuResp;
      if (!res.ok) {
        throw new Error(
          json.error?.message ?? `Zhipu request failed (${res.status})`,
        );
      }
      all.push(json);
      for (const d of json.data ?? []) {
        if (d.url) urls.push(d.url);
      }
    }
    const latencyMs = Date.now() - start;
    const { amount, currency } = priceForModel(model, req.size, urls.length || count);
    const { costUsd, costCny } = toUsdCny(amount, currency);
    return {
      imageUrls: urls,
      rawResponse: all,
      latencyMs,
      costUsd,
      costCny,
      currency,
    };
  },
};
