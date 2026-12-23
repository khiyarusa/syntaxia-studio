import type { LanguageDefinition, ProjectFile } from '../bridge/types';
import { serializeBlocks, type BlockNode } from '../blocks';

export function makeBlockState(
  project: ProjectFile,
  language: LanguageDefinition,
  previous: BlockNode[],
  next: BlockNode[],
  _lang?: 'en' | 'fa',
) {
  let past: unknown[] = [];
  try {
    const parsed = JSON.parse(project.workspace.blockPastJson ?? '[]');
    if (Array.isArray(parsed)) past = parsed;
  } catch {
    past = [];
  }
  return {
    blocksJson: JSON.stringify(next),
    blockPastJson: JSON.stringify([...past, previous].slice(-40)),
    blockFutureJson: '[]',
    source: serializeBlocks(language, next),
  };
}
