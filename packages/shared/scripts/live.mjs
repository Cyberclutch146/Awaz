// Sets the flag in a way that works in PowerShell too.
import { spawnSync } from 'node:child_process';

const { status } = spawnSync('pnpm exec vitest run src/delivery/live.test.ts', { stdio: 'inherit', shell: true, env: { ...process.env, AWAZ_LIVE: '1' } });
process.exit(status ?? 1);
