import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const ARK_BASE = "https://ark.cn-beijing.volces.com/api/v3";

interface ArkResp {
  data?: Array<{ url?: string; b64_json?: string }>;
  error?: { message?: string };
  usage?: { generated_images?: number };
}

export const volcengineProvider: ProviderDefinition = {
  id: "volcengine",
  name: "火山引擎豆包",
  description:
    "火山引擎 ARK 平台的豆包 (Doubao) Seedream / SeedEdit 图像模型。需要在 ARK 控制台为模型创建 endpoint，输入 endpoint ID。",
  docsUrl: "https://www.volcengine.com/docs/82379",
  keyPlaceholder: "ARK API Key",
  baseUrlOptional: true,
  baseUrlPlaceholder: ARK_BASE,
  models: [
    {
      id: "doubao-seedream-3-0-t2i-250415",
      label: "豆包 Seedream 3.0",
      sizes: ["1024x1024", "1024x768", "768x1024", "1024x576", "576x1024"],
      defaultSize: "1024x1024",
      supportsBatch: false,
      maxBatch: 1,
      pricing: { kind: "per_image", amount: 0.259, currency: "CNY" },
    },
    {
      id: "doubao-seedream-2-0",
      label: "豆包 Seedream 2.0",
      sizes: ["1024x1024", "1024x768", "768x1024"],
      defaultSize: "1024x1024",
      supportsBatch: false,
      maxBatch: 1,
      pricing: { kind: "per_image", amount: 0.16, currency: "CNY" },
    },
  ],
};

export const volcengineClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = volcengineProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Volcengine model: ${req.model}`);
    const base = (req.baseUrl ?? ARK_BASE).replace(/\/$/, "");

    const urls: string[] = [];
    const all: ArkResp[] = [];
    const start = Date.now();
    const count = Math.max(1, req.count);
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
          response_format: "url",
        }),
      });
      const json = (await res.json()) as ArkResp;
      if (!res.ok) {
        throw new Error(
          json.error?.message ?? `Volcengine request failed (${res.status})`,
        );
      }
      all.push(json);
      for (const d of json.data ?? []) {
        if (d.url) urls.push(d.url);
        else if (d.b64_json) urls.push(`data:image/png;base64,${d.b64_json}`);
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
