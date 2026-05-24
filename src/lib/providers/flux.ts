import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const BFL_BASE = "https://api.bfl.ai/v1";

interface BflCreateResp {
  id?: string;
  polling_url?: string;
  message?: string;
}

interface BflPollResp {
  status: string;
  result?: { sample?: string };
  error?: string;
}

export const fluxProvider: ProviderDefinition = {
  id: "flux",
  name: "Black Forest Labs (Flux)",
  description: "Flux Pro / Ultra / Dev models via the BFL API.",
  docsUrl: "https://docs.bfl.ai",
  keyPlaceholder: "your-bfl-api-key",
  baseUrlOptional: true,
  baseUrlPlaceholder: BFL_BASE,
  models: [
    {
      id: "flux-pro-1.1",
      label: "FLUX 1.1 Pro",
      sizes: ["1024x1024", "1024x1792", "1792x1024", "1440x960", "960x1440"],
      defaultSize: "1024x1024",
      pricing: { kind: "per_image", amount: 0.04, currency: "USD" },
    },
    {
      id: "flux-pro-1.1-ultra",
      label: "FLUX 1.1 Pro Ultra",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      pricing: { kind: "per_image", amount: 0.06, currency: "USD" },
    },
    {
      id: "flux-pro",
      label: "FLUX Pro",
      sizes: ["1024x1024", "1024x1792", "1792x1024"],
      defaultSize: "1024x1024",
      pricing: { kind: "per_image", amount: 0.05, currency: "USD" },
    },
    {
      id: "flux-dev",
      label: "FLUX Dev",
      sizes: ["1024x1024", "1024x1792", "1792x1024"],
      defaultSize: "1024x1024",
      pricing: { kind: "per_image", amount: 0.025, currency: "USD" },
    },
  ],
};

async function pollBfl(
  base: string,
  apiKey: string,
  initial: BflCreateResp,
): Promise<BflPollResp> {
  const url = initial.polling_url ?? `${base}/get_result?id=${initial.id}`;
  const start = Date.now();
  while (Date.now() - start < 120_000) {
    await new Promise((r) => setTimeout(r, 1500));
    const res = await fetch(url, {
      headers: { "x-key": apiKey },
    });
    const json = (await res.json()) as BflPollResp;
    if (
      json.status === "Ready" ||
      json.status === "Error" ||
      json.status === "Failed"
    ) {
      return json;
    }
  }
  throw new Error("BFL polling timed out after 120s");
}

export const fluxClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = fluxProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Flux model: ${req.model}`);
    const base = (req.baseUrl ?? BFL_BASE).replace(/\/$/, "");
    const isAspect = req.size.includes(":");

    const body: Record<string, unknown> = {
      prompt: req.prompt,
    };
    if (isAspect) {
      body.aspect_ratio = req.size;
    } else {
      const [w, h] = req.size.split("x").map(Number);
      body.width = w;
      body.height = h;
    }
    if (req.negativePrompt) body.negative_prompt = req.negativePrompt;

    const urls: string[] = [];
    const start = Date.now();
    const count = Math.max(1, req.count);
    for (let i = 0; i < count; i++) {
      const res = await fetch(`${base}/${req.model}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-key": req.apiKey,
        },
        body: JSON.stringify(body),
      });
      const json = (await res.json()) as BflCreateResp;
      if (!res.ok || !json.id) {
        throw new Error(json.message ?? `BFL request failed (${res.status})`);
      }
      const result = await pollBfl(base, req.apiKey, json);
      if (result.status !== "Ready") {
        throw new Error(result.error ?? `BFL job ${result.status}`);
      }
      if (result.result?.sample) urls.push(result.result.sample);
    }
    const latencyMs = Date.now() - start;
    const { amount, currency } = priceForModel(model, req.size, urls.length || count);
    const { costUsd, costCny } = toUsdCny(amount, currency);
    return {
      imageUrls: urls,
      latencyMs,
      costUsd,
      costCny,
      currency,
    };
  },
};
