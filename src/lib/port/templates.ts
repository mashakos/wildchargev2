// Loads a ported page template (content/templates/<key>.json).
import { getEntry } from 'astro:content';
import type { PageContext, SectionData } from './types';

export async function getTemplate(key: string): Promise<SectionData[]> {
  const entry = await getEntry('templates', key);
  if (!entry) throw new Error(`content/templates/${key}.json is missing — run \`npm run port:sections\``);
  return entry.data.sections as SectionData[];
}

export type { PageContext };
