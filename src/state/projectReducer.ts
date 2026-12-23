import type {
  FeatureKey,
  FixAction,
  GrammarOptions,
  KeywordLanguage,
  LanguageDefinition,
  OperatorKey,
  PackKey,
  ProjectFile,
  SyntaxStyle,
  TypeDefinitions,
  TypingMode,
} from '../bridge/types';
import { applyFixAction } from '../validation';

export interface ProjectHistoryState {
  project: ProjectFile | null;
  past: ProjectFile[];
  future: ProjectFile[];
}

export type ProjectAction =
  | { type: 'load'; project: ProjectFile }
  | { type: 'reset' }
  | { type: 'setName'; value: string }
  | { type: 'setTagline'; lang: KeywordLanguage; value: string }
  | { type: 'setKeywordLanguage'; value: KeywordLanguage }
  | { type: 'setKeyword'; role: string; lang: KeywordLanguage; value: string }
  | { type: 'setTyping'; value: TypingMode }
  | { type: 'setSyntaxStyle'; value: SyntaxStyle }
  | { type: 'setOperator'; operator: OperatorKey; value: boolean }
  | { type: 'setFeature'; feature: FeatureKey; value: boolean }
  | { type: 'setPack'; pack: PackKey; value: boolean }
  | { type: 'setTypeDefinitions'; types: TypeDefinitions }
  | { type: 'setGrammar'; patch: Partial<GrammarOptions> }
  | { type: 'setPlaygroundCode'; value: string }
  | { type: 'setRtlCode'; value: boolean }
  | {
      type: 'applyBlockState';
      blocksJson: string;
      blockPastJson: string;
      blockFutureJson: string;
      source: string;
    }
  | { type: 'applyFix'; fix: FixAction }
  | { type: 'undo' }
  | { type: 'redo' };

export const HISTORY_LIMIT = 100;

export const initialProjectHistory: ProjectHistoryState = {
  project: null,
  past: [],
  future: [],
};

function commit(
  state: ProjectHistoryState,
  update: (project: ProjectFile) => ProjectFile,
): ProjectHistoryState {
  if (!state.project) return state;
  const next = update(state.project);
  if (next === state.project) return state;
  const past = [...state.past, state.project].slice(-HISTORY_LIMIT);
  return {
    project: { ...next, revision: state.project.revision + 1 },
    past,
    future: [],
  };
}

function updateLanguage(
  language: LanguageDefinition,
  action: ProjectAction,
): LanguageDefinition {
  switch (action.type) {
    case 'setName':
      return { ...language, name: action.value };
    case 'setTagline':
      return {
        ...language,
        description: { ...language.description, [action.lang]: action.value },
      };
    case 'setKeywordLanguage':
      return { ...language, keywordLanguage: action.value };
    case 'setTyping':
      return { ...language, typing: action.value };
    case 'setSyntaxStyle':
      return { ...language, syntaxStyle: action.value };
    case 'setOperator':
      return {
        ...language,
        operators: { ...language.operators, [action.operator]: action.value },
      };
    case 'setFeature':
      return {
        ...language,
        features: { ...language.features, [action.feature]: action.value },
      };
    case 'setPack':
      return {
        ...language,
        packs: { ...language.packs, [action.pack]: action.value },
      };
    case 'setTypeDefinitions':
      return { ...language, types: action.types };
    case 'setGrammar':
      return {
        ...language,
        grammar: { ...language.grammar, ...action.patch } as GrammarOptions,
      };
    case 'setPlaygroundCode':
    case 'setRtlCode':
    case 'applyBlockState':
      return language;
    case 'setKeyword': {
      const existing = language.keywords[action.role];
      if (!existing) return language;
      if (existing[action.lang] === action.value) return language;
      return {
        ...language,
        keywords: {
          ...language.keywords,
          [action.role]: { ...existing, [action.lang]: action.value },
        },
      };
    }
    case 'applyFix':
      return applyFixAction(language, action.fix);
    default:
      return language;
  }
}

export function projectReducer(
  state: ProjectHistoryState,
  action: ProjectAction,
): ProjectHistoryState {
  switch (action.type) {
    case 'load':
      return { project: action.project, past: [], future: [] };
    case 'reset':
      return initialProjectHistory;
    case 'setName':
    case 'setTagline':
    case 'setKeywordLanguage':
    case 'setKeyword':
    case 'setTyping':
    case 'setSyntaxStyle':
    case 'setOperator':
    case 'setFeature':
    case 'setPack':
    case 'setTypeDefinitions':
    case 'setGrammar':
    case 'applyFix':
      return commit(state, (project) => {
        const language = updateLanguage(project.language, action);
        if (language === project.language) return project;
        return { ...project, language };
      });
    case 'setPlaygroundCode':
      return commit(state, (project) => {
        if (project.workspace.playgroundCode === action.value) return project;
        return {
          ...project,
          workspace: { ...project.workspace, playgroundCode: action.value },
        };
      });
    case 'setRtlCode':
      return commit(state, (project) => {
        if (project.workspace.rtlCode === action.value) return project;
        return {
          ...project,
          workspace: { ...project.workspace, rtlCode: action.value },
        };
      });
    case 'applyBlockState':
      return commit(state, (project) => {
        const ws = project.workspace;
        if (
          ws.blocksJson === action.blocksJson &&
          ws.playgroundCode === action.source
        ) {
          return project;
        }
        return {
          ...project,
          workspace: {
            ...ws,
            blocksJson: action.blocksJson,
            blockPastJson: action.blockPastJson,
            blockFutureJson: action.blockFutureJson,
            playgroundCode: action.source,
          },
        };
      });
    case 'undo': {
      if (!state.project || state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        project: {
          ...previous,
          revision: state.project.revision + 1,
        },
        past: state.past.slice(0, -1),
        future: [state.project, ...state.future].slice(0, HISTORY_LIMIT),
      };
    }
    case 'redo': {
      if (!state.project || state.future.length === 0) return state;
      const next = state.future[0];
      return {
        project: {
          ...next,
          revision: state.project.revision + 1,
        },
        past: [...state.past, state.project].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
      };
    }
    default:
      return state;
  }
}
