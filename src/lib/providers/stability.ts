import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const STABILITY_BASE = "https://api.stability.ai";

export const stabilityProvider: ProviderDefinition = {
  id: "stability",
  name: "Stability AI",
  description: "Stable Diffusion 3, Ultra, Core, SDXL family from Stability AI.",
  docsUrl: "https://platform.stability.ai/docs/api-reference",
  keyPlaceholder: "sk-...",
  baseUrlOptional: true,
  baseUrlPlaceholder: STABILITY_BASE,
  models: [
    {
      id: "ultra",
      label: "Stable Image Ultra",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      pricing: { kind: "per_image", amount: 0.08, currency: "USD" },
    },
    {
      id: "core",
      label: "Stable Image Core",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      pricing: { kind: "per_image", amount: 0.03, currency: "USD" },
    },
    {
      id: "sd3.5-large",
      label: "Stable Diffusion 3.5 Large",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      pricing: { kind: "per_image", amount: 0.065, currency: "USD" },
    },
    {
      id: "sd3.5-medium",
      label: "Stable Diffusion 3.5 Medium",
      sizes: ["1:1", "16:9", "9:16", "3:2", "2:3", "4:5", "5:4"],
      defaultSize: "1:1",
      pricing: { kind: "per_image", amount: 0.035, currency: "USD" },
    },
  ],
};

export const stabilityClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = stabilityProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Stability model: ${req.model}`);
    const base = (req.baseUrl ?? STABILITY_BASE).replace(/\/$/, "");
    const path =
      req.model === "ultra"
        ? "/v2beta/stable-image/generate/ultra"
        : req.model === "core"
          ? "/v2beta/stable-image/generate/core"
          : "/v2beta/stable-image/generate/sd3";

    const form = new FormData();
    form.append("prompt", req.prompt);
    form.append("aspect_ratio", req.size);
    form.append("output_format", "png");
    if (req.negativePrompt) form.append("negative_prompt", req.negativePrompt);
    if (req.model.startsWith("sd3")) form.append("model", req.model);

    const count = Math.max(1, req.count);
    const urls: string[] = [];
    const start = Date.now();
    for (let i = 0; i < count; i++) {
      const res = await fetch(`${base}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${req.apiKey}`,
          Accept: "image/*",
        },
        body: form,
      });
      if (!res.ok) {
        let msg = `Stability request failed (${res.status})`;
        try {
          const errJson = (await res.json()) as { errors?: string[]; name?: string };
          msg = errJson.errors?.join("; ") ?? errJson.name ?? msg;
        } catch {}
        throw new Error(msg);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      urls.push(`data:image/png;base64,${buf.toString("base64")}`);
    }
    const latencyMs = Date.now() - start;
    const { amount, currency } = priceForModel(model, req.size, urls.length);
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
