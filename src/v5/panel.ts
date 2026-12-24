export type V5DialogName =
  | 'learn'
  | 'gallery'
  | 'copilot'
  | 'share'
  | 'settings'
  | 'shortcuts'
  | 'about';

export type V5Panel =
  | { kind: 'none' }
  | { kind: 'examples' }
  | { kind: 'allBlocks' }
  | { kind: 'run' }
  | { kind: 'advanced'; topic?: string }
  | { kind: 'palette' }
  | { kind: 'quickSettings' }
  | { kind: 'debugger' }
  | { kind: 'dialog'; name: V5DialogName };
