import registry from '../examples/fixtures/pack-registry.json';
import type { LocalizedText, PackKey } from './bridge/types';

export interface PackRegistryEntry {
  id: PackKey;
  name: LocalizedText;
  description: LocalizedText;
  status: 'stable' | 'planned';
  stage: string;
  functions: string[];
}

/** Single source of truth for pack UI copy: examples/fixtures/pack-registry.json */
export const PACKS = registry as PackRegistryEntry[];
