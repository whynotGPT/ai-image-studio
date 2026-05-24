import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const REPLICATE_BASE = "https://api.replicate.com/v1";

interface PredictionResp {
  id: string;
  status: "starting" | "processing" | "succeeded" | "failed" | "canceled";
  output?: string | string[];
  error?: string;
  urls?: { get: string };
}

export const replicateProvider: ProviderDefinition = {
  id: "replicate",
  name: "Replicate",
  description: "Aggregator with Flux, SDXL, Recraft and many community models.",
  docsUrl: "https://replicate.com/docs",
  keyPlaceholder: "r8_...",
  baseUrlOptional: true,
  baseUrlPlaceholder: REPLICATE_BASE,
  models: [
    {
      id: "black-forest-labs/flux-schnell",
      label: "Flux Schnell",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      supportsBatch: true,
      maxBatch: 4,
      pricing: { kind: "per_image", amount: 0.003, currency: "USD" },
    },
    {
      id: "black-forest-labs/flux-dev",
      label: "Flux Dev",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      supportsBatch: true,
      maxBatch: 4,
      pricing: { kind: "per_image", amount: 0.025, currency: "USD" },
    },
    {
      id: "black-forest-labs/flux-pro",
      label: "Flux Pro",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      pricing: { kind: "per_image", amount: 0.055, currency: "USD" },
    },
    {
      id: "stability-ai/sdxl",
      label: "SDXL",
      sizes: ["1024x1024", "768x1344", "1344x768"],
      defaultSize: "1024x1024",
      supportsBatch: true,
      maxBatch: 4,
      pricing: { kind: "per_image", amount: 0.0035, currency: "USD" },
    },
  ],
};

async function pollPrediction(
  base: string,
  apiKey: string,
  prediction: PredictionResp,
): Promise<PredictionResp> {
  let current = prediction;
  const startedAt = Date.now();
  while (current.status === "starting" || current.status === "processing") {
    if (Date.now() - startedAt > 120_000) {
      throw new Error("Replicate prediction timed out after 120s");
    }
    await new Promise((r) => setTimeout(r, 1500));
    const url = current.urls?.get ?? `${base}/predictions/${current.id}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    current = (await res.json()) as PredictionResp;
  }
  return current;
}

export const replicateClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = replicateProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Replicate model: ${req.model}`);
    const base = (req.baseUrl ?? REPLICATE_BASE).replace(/\/$/, "");

    const input: Record<string, unknown> = {
      prompt: req.prompt,
      num_outputs: Math.max(1, req.count),
    };
    if (req.model.startsWith("black-forest-labs/flux")) {
      input.aspect_ratio = req.size;
      input.output_format = "png";
    } else if (req.model === "stability-ai/sdxl") {
      const [w, h] = req.size.split("x").map(Number);
      input.width = w;
      input.height = h;
      if (req.negativePrompt) input.negative_prompt = req.negativePrompt;
    }

    const start = Date.now();
    const res = await fetch(`${base}/models/${req.model}/predictions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${req.apiKey}`,
        "Content-Type": "application/json",
        Prefer: "wait=60",
      },
      body: JSON.stringify({ input }),
    });
    const json = (await res.json()) as PredictionResp & { detail?: string };
    if (!res.ok) {
      throw new Error(
        json.detail ?? json.error ?? `Replicate request failed (${res.status})`,
      );
    }
    const finished = await pollPrediction(base, req.apiKey, json);
    const latencyMs = Date.now() - start;
    if (finished.status !== "succeeded") {
      throw new Error(finished.error ?? `Replicate prediction ${finished.status}`);
    }
    const out = finished.output;
    const imageUrls = Array.isArray(out) ? out : out ? [out] : [];
    const { amount, currency } = priceForModel(model, req.size, imageUrls.length);
    const { costUsd, costCny } = toUsdCny(amount, currency);
    return {
      imageUrls,
      rawResponse: finished,
      latencyMs,
      costUsd,
      costCny,
      currency,
    };
  },
};
