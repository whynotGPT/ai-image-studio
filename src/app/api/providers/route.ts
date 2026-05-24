import { NextResponse } from "next/server";
import { PROVIDERS } from "@/lib/providers";

export async function GET() {
  return NextResponse.json({
    providers: PROVIDERS.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      docsUrl: p.docsUrl,
      keyPlaceholder: p.keyPlaceholder,
      baseUrlOptional: p.baseUrlOptional,
      baseUrlPlaceholder: p.baseUrlPlaceholder,
      models: p.models.map((m) => ({
        id: m.id,
        label: m.label,
        sizes: m.sizes,
        defaultSize: m.defaultSize,
        supportsBatch: m.supportsBatch ?? false,
        maxBatch: m.maxBatch ?? 1,
        supportsNegativePrompt: m.supportsNegativePrompt ?? false,
        pricing: m.pricing,
      })),
    })),
  });
}
