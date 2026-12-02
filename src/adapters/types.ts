import type { Dna } from '../dna.js';

export interface OutFile {
  path: string;
  content: string;
  /** If true, only the block between themedna markers is managed; user content outside is preserved. */
  merge?: boolean;
}
export interface Adapter {
  id: string;
  label: string;
  render(dna: Dna): OutFile[];
}
