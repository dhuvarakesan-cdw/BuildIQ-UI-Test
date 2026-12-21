import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

type ShellSeed = { initialHash: string; initialTheme: 'light' | 'dark' };
type FoundationSeed = {
  scenarios: Record<string, string[]>;
  fixtures: Record<string, ShellSeed>;
};

export function loadShellSeed(criterion: string): ShellSeed {
  const path = resolve(__dirname, '../fixtures/feat-000-foundation.seed.json');
  const seed: FoundationSeed = JSON.parse(readFileSync(path, 'utf8'));
  const [record] = seed.scenarios[criterion] ?? [];
  const shell = seed.fixtures[record];
  if (!shell) throw new Error(`Missing Activity shell fixture for ${criterion}`);
  return shell;
}
