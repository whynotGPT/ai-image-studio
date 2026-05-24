export type Currency = "USD" | "CNY";

export interface ModelOption {
  id: string;
  label: string;
  sizes: string[];
  defaultSize: string;
  supportsNegativePrompt?: boolean;
  supportsBatch?: boolean;
  maxBatch?: number;
  pricing: ModelPricing;
}

export type ModelPricing =
  | { kind: "per_image"; amount: number; currency: Currency }
  | {
      kind: "per_image_by_size";
      table: Record<string, number>;
      currency: Currency;
    };

export interface ProviderDefinition {
  id: string;
  name: string;
  description: string;
  docsUrl: string;
  keyPlaceholder: string;
  baseUrlOptional?: boolean;
  baseUrlPlaceholder?: string;
  models: ModelOption[];
}

export interface GenerationRequest {
  prompt: string;
  negativePrompt?: string;
  model: string;
  size: string;
  count: number;
  apiKey: string;
  baseUrl?: string;
}

export interface GenerationResult {
  imageUrls: string[];
  rawResponse?: unknown;
  latencyMs: number;
  costUsd: number;
  costCny: number;
  currency: Currency;
}

export interface ProviderClient {
  generate(req: GenerationRequest): Promise<GenerationResult>;
}

export function priceForModel(
  model: ModelOption,
  size: string,
  count: number,
): { amount: number; currency: Currency } {
  if (model.pricing.kind === "per_image") {
    return {
      amount: model.pricing.amount * count,
      currency: model.pricing.currency,
    };
  }
  const perImage =
    model.pricing.table[size] ?? Object.values(model.pricing.table)[0] ?? 0;
  return {
    amount: perImage * count,
    currency: model.pricing.currency,
  };
}

const USD_TO_CNY = 7.25;

export function toUsdCny(
  amount: number,
  currency: Currency,
): { costUsd: number; costCny: number } {
  if (currency === "USD") {
    return { costUsd: amount, costCny: amount * USD_TO_CNY };
  }
  return { costUsd: amount / USD_TO_CNY, costCny: amount };
}
