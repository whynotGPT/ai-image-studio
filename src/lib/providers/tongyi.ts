import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const DASHSCOPE_BASE = "https://dashscope.aliyuncs.com";

interface TaskCreateResp {
  output?: { task_id?: string; task_status?: string };
  request_id?: string;
  code?: string;
  message?: string;
}
interface TaskQueryResp {
  output?: {
    task_status: string;
    results?: Array<{ url?: string }>;
    message?: string;
  };
  code?: string;
  message?: string;
}

export const tongyiProvider: ProviderDefinition = {
  id: "tongyi",
  name: "阿里通义万相",
  description: "阿里云 DashScope 平台的通义万相 (wanx) 系列图像模型。",
  docsUrl:
    "https://help.aliyun.com/zh/dashscope/developer-reference/api-details-9",
  keyPlaceholder: "sk-... (DashScope API Key)",
  baseUrlOptional: true,
  baseUrlPlaceholder: DASHSCOPE_BASE,
  models: [
    {
      id: "wanx2.1-t2i-turbo",
      label: "通义万相 2.1 Turbo",
      sizes: ["1024*1024", "1280*720", "720*1280", "1440*960", "960*1440"],
      defaultSize: "1024*1024",
      supportsBatch: true,
      maxBatch: 4,
      supportsNegativePrompt: true,
      pricing: { kind: "per_image", amount: 0.14, currency: "CNY" },
    },
    {
      id: "wanx2.1-t2i-plus",
      label: "通义万相 2.1 Plus",
      sizes: ["1024*1024", "1280*720", "720*1280", "1440*960", "960*1440"],
      defaultSize: "1024*1024",
      supportsBatch: true,
      maxBatch: 4,
      supportsNegativePrompt: true,
      pricing: { kind: "per_image", amount: 0.2, currency: "CNY" },
    },
    {
      id: "wanx-v1",
      label: "通义万相 v1",
      sizes: ["1024*1024", "720*1280", "1280*720"],
      defaultSize: "1024*1024",
      supportsBatch: true,
      maxBatch: 4,
      supportsNegativePrompt: true,
      pricing: { kind: "per_image", amount: 0.16, currency: "CNY" },
    },
  ],
};

async function pollTask(
  base: string,
  apiKey: string,
  taskId: string,
): Promise<TaskQueryResp> {
  const start = Date.now();
  while (Date.now() - start < 180_000) {
    const res = await fetch(`${base}/api/v1/tasks/${taskId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const json = (await res.json()) as TaskQueryResp;
    const status = json.output?.task_status;
    if (status === "SUCCEEDED" || status === "FAILED" || status === "UNKNOWN") {
      return json;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("通义万相任务超时 (180s)");
}

export const tongyiClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = tongyiProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Tongyi model: ${req.model}`);
    const base = (req.baseUrl ?? DASHSCOPE_BASE).replace(/\/$/, "");
    const body = {
      model: req.model,
      input: {
        prompt: req.prompt,
        negative_prompt: req.negativePrompt,
      },
      parameters: {
        size: req.size,
        n: Math.max(1, req.count),
      },
    };
    const start = Date.now();
    const res = await fetch(
      `${base}/api/v1/services/aigc/text2image/image-synthesis`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${req.apiKey}`,
          "Content-Type": "application/json",
          "X-DashScope-Async": "enable",
        },
        body: JSON.stringify(body),
      },
    );
    const json = (await res.json()) as TaskCreateResp;
    if (!res.ok || !json.output?.task_id) {
      throw new Error(
        json.message ?? `通义万相 任务创建失败 (${res.status})`,
      );
    }
    const result = await pollTask(base, req.apiKey, json.output.task_id);
    const latencyMs = Date.now() - start;
    if (result.output?.task_status !== "SUCCEEDED") {
      throw new Error(result.output?.message ?? "通义万相任务失败");
    }
    const urls = result.output.results
      ?.map((r) => r.url)
      .filter((u): u is string => Boolean(u)) ?? [];
    const { amount, currency } = priceForModel(model, req.size, urls.length);
    const { costUsd, costCny } = toUsdCny(amount, currency);
    return {
      imageUrls: urls,
      rawResponse: result,
      latencyMs,
      costUsd,
      costCny,
      currency,
    };
  },
};
