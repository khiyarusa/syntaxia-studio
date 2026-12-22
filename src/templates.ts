import salamJson from '../examples/templates/salam.json';
import boltJson from '../examples/templates/bolt.json';
import pixelJson from '../examples/templates/pixel.json';
import dataflowJson from '../examples/templates/dataflow.json';
import coreJson from '../examples/templates/core.json';
import webbyJson from '../examples/templates/webby.json';
import calcJson from '../examples/templates/calc.json';
import chattyJson from '../examples/templates/chatty.json';
import questJson from '../examples/templates/quest.json';
import parsiJson from '../examples/templates/parsi.json';
import kiddoJson from '../examples/templates/kiddo.json';
import type { LanguageDefinition } from './bridge/types';

/** The JSON files in examples/templates are the single source of truth. */
export const TEMPLATES: LanguageDefinition[] = [
  salamJson,
  boltJson,
  pixelJson,
  dataflowJson,
  coreJson,
  webbyJson,
  calcJson,
  chattyJson,
  questJson,
  parsiJson,
  kiddoJson,
] as unknown as LanguageDefinition[];

export function cloneTemplate(template: LanguageDefinition): LanguageDefinition {
  return JSON.parse(JSON.stringify(template)) as LanguageDefinition;
}

export function findTemplate(id: string): LanguageDefinition | undefined {
  return TEMPLATES.find((template) => template.id === id);
}

export const TEMPLATE_ACCENTS: Record<string, string> = {
  salam: '#2E9E5B',
  bolt: '#D97706',
  pixel: '#C2417A',
  dataflow: '#2F7FB8',
  core: '#6B5BD2',
  webby: '#0F8B8D',
  calc: '#2E9E5B',
  chatty: '#D97706',
  quest: '#C2417A',
  parsi: '#2F7FB8',
  kiddo: '#6B5BD2',
};

export const TEMPLATE_GLYPHS: Record<string, string> = {
  salam: 'س',
  bolt: '⚡',
  pixel: '◆',
  dataflow: '▤',
  core: '{}',
  webby: '◈',
  calc: '±',
  chatty: '💬',
  quest: '⚔',
  parsi: 'پ',
  kiddo: '★',
};
