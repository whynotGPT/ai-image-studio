import { openaiClient, openaiProvider } from "./openai";
import { stabilityClient, stabilityProvider } from "./stability";
import { replicateClient, replicateProvider } from "./replicate";
import { tongyiClient, tongyiProvider } from "./tongyi";
import { zhipuClient, zhipuProvider } from "./zhipu";
import { volcengineClient, volcengineProvider } from "./volcengine";
import { fluxClient, fluxProvider } from "./flux";
import { imagenClient, imagenProvider } from "./imagen";
import type { ProviderClient, ProviderDefinition } from "./types";

export const PROVIDERS: ProviderDefinition[] = [
  openaiProvider,
  stabilityProvider,
  replicateProvider,
  fluxProvider,
  imagenProvider,
  tongyiProvider,
  zhipuProvider,
  volcengineProvider,
];

const CLIENTS: Record<string, ProviderClient> = {
  openai: openaiClient,
  stability: stabilityClient,
  replicate: replicateClient,
  flux: fluxClient,
  imagen: imagenClient,
  tongyi: tongyiClient,
  zhipu: zhipuClient,
  volcengine: volcengineClient,
};

export function getProvider(id: string): ProviderDefinition | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export function getClient(id: string): ProviderClient | undefined {
  return CLIENTS[id];
}

export type { ProviderDefinition, ProviderClient } from "./types";
