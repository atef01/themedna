import path from 'node:path';
import { readJson } from './util.js';

export type Profile = 'minimal' | 'standard' | 'full';

export interface Config {
  name?: string;
  ignore?: string[];
  componentDirs?: string[];
  targets?: string[];
  out?: string;
  profile?: Profile;
  rules?: { id: string; text: string; severity?: 'must' | 'should' }[];
  lint?: {
    ignore?: string[];
    rules?: Record<string, 'error' | 'warn' | 'off'>;
    allowColors?: string[];
    checkPrimitives?: boolean;
  };
  budget?: {
    alwaysLoadedTokens?: number;
  };
}
export const CONFIG_FILE = 'themedna.config.json';
export const loadConfig = (root: string): Config => readJson<Config>(path.join(root, CONFIG_FILE)) ?? {};
