import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

export const openaiProvider: ProviderDefinition = {
  id: "openai",
  name: "OpenAI",
  description: "DALL·E 3 and gpt-image-1 from OpenAI.",
  docsUrl: "https://platform.openai.com/docs/api-reference/images",
  keyPlaceholder: "sk-...",
  baseUrlOptional: true,
  baseUrlPlaceholder: "https://api.openai.com/v1",
  models: [
    {
      id: "gpt-image-1",
      label: "gpt-image-1",
      sizes: ["1024x1024", "1024x1536", "1536x1024", "auto"],
      defaultSize: "1024x1024",
      supportsBatch: true,
      maxBatch: 4,
      pricing: {
        kind: "per_image_by_size",
        currency: "USD",
        table: {
          "1024x1024": 0.04,
          "1024x1536": 0.06,
          "1536x1024": 0.06,
          auto: 0.04,
        },
      },
    },
    {
      id: "dall-e-3",
      label: "DALL·E 3",
      sizes: ["1024x1024", "1024x1792", "1792x1024"],
      defaultSize: "1024x1024",
      supportsBatch: false,
      maxBatch: 1,
      pricing: {
        kind: "per_image_by_size",
        currency: "USD",
        table: {
          "1024x1024": 0.04,
          "1024x1792": 0.08,
          "1792x1024": 0.08,
        },
      },
    },
    {
      id: "dall-e-2",
      label: "DALL·E 2",
      sizes: ["256x256", "512x512", "1024x1024"],
      defaultSize: "1024x1024",
      supportsBatch: true,
      maxBatch: 10,
      pricing: {
        kind: "per_image_by_size",
        currency: "USD",
        table: {
          "256x256": 0.016,
          "512x512": 0.018,
          "1024x1024": 0.02,
        },
      },
    },
  ],
};

export const openaiClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = openaiProvider.models.find((m) => m.id === req.model);
    if (!model) {
      throw new Error(`Unknown OpenAI model: ${req.model}`);
    }
    const base = (req.baseUrl ?? "https://api.openai.com/v1").replace(/\/$/, "");
    const url = `${base}/images/generations`;
    const body: Record<string, unknown> = {
      model: req.model,
      prompt: req.prompt,
      n: req.model === "dall-e-3" ? 1 : Math.max(1, req.count),
      size: req.size,
    };
    if (req.model === "dall-e-3" || req.model === "dall-e-2") {
      body.response_format = "url";
    }

    const start = Date.now();
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${req.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    const latencyMs = Date.now() - start;
    const json = (await res.json()) as {
      data?: Array<{ url?: string; b64_json?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(
        json.error?.message ?? `OpenAI request failed (${res.status})`,
      );
    }
    const imageUrls =
      json.data
        ?.map((d) =>
          d.url
            ? d.url
            : d.b64_json
              ? `data:image/png;base64,${d.b64_json}`
              : null,
        )
        .filter((s): s is string => Boolean(s)) ?? [];

    const { amount, currency } = priceForModel(model, req.size, imageUrls.length || req.count);
    const { costUsd, costCny } = toUsdCny(amount, currency);
    return {
      imageUrls,
      rawResponse: json,
      latencyMs,
      costUsd,
      costCny,
      currency,
    };
  },
};
