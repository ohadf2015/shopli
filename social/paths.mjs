import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const OUT_ROOT = process.env.SHOPLI_SOCIAL_DIR || join(homedir(), '.cache', 'shopli-social');
mkdirSync(OUT_ROOT, { recursive: true });
