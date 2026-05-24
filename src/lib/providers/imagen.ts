import {
  ProviderClient,
  ProviderDefinition,
  GenerationRequest,
  GenerationResult,
  priceForModel,
  toUsdCny,
} from "./types";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

interface ImagenResp {
  predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }>;
  error?: { message?: string };
}

export const imagenProvider: ProviderDefinition = {
  id: "imagen",
  name: "Google Imagen",
  description:
    "Google AI Studio Imagen 3 family via the Generative Language API.",
  docsUrl:
    "https://ai.google.dev/gemini-api/docs/imagen",
  keyPlaceholder: "AIza... (Google AI Studio key)",
  baseUrlOptional: true,
  baseUrlPlaceholder: GEMINI_BASE,
  models: [
    {
      id: "imagen-3.0-generate-002",
      label: "Imagen 3",
      sizes: ["1:1", "3:4", "4:3", "9:16", "16:9"],
      defaultSize: "1:1",
      supportsBatch: true,
      maxBatch: 4,
      pricing: { kind: "per_image", amount: 0.04, currency: "USD" },
    },
    {
      id: "imagen-3.0-fast-generate-001",
      label: "Imagen 3 Fast",
      sizes: ["1:1", "3:4", "4:3", "9:16", "16:9"],
      defaultSize: "1:1",
      supportsBatch: true,
      maxBatch: 4,
      pricing: { kind: "per_image", amount: 0.02, currency: "USD" },
    },
  ],
};

export const imagenClient: ProviderClient = {
  async generate(req: GenerationRequest): Promise<GenerationResult> {
    const model = imagenProvider.models.find((m) => m.id === req.model);
    if (!model) throw new Error(`Unknown Imagen model: ${req.model}`);
    const base = (req.baseUrl ?? GEMINI_BASE).replace(/\/$/, "");
    const url = `${base}/models/${req.model}:predict?key=${encodeURIComponent(req.apiKey)}`;
    const body = {
      instances: [{ prompt: req.prompt }],
      parameters: {
        sampleCount: Math.max(1, req.count),
        aspectRatio: req.size,
      },
    };
    const start = Date.now();
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as ImagenResp;
    const latencyMs = Date.now() - start;
    if (!res.ok) {
      throw new Error(
        json.error?.message ?? `Imagen request failed (${res.status})`,
      );
    }
    const urls =
      json.predictions
        ?.map((p) =>
          p.bytesBase64Encoded
            ? `data:${p.mimeType ?? "image/png"};base64,${p.bytesBase64Encoded}`
            : null,
        )
        .filter((s): s is string => Boolean(s)) ?? [];
    const { amount, currency } = priceForModel(
      model,
      req.size,
      urls.length || req.count,
    );
    const { costUsd, costCny } = toUsdCny(amount, currency);
    return {
      imageUrls: urls,
      rawResponse: json,
      latencyMs,
      costUsd,
      costCny,
      currency,
    };
  },
};
