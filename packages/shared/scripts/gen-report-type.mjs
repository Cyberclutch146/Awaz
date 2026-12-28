// Writes src/report/report.gen.ts from schema/report.v1.json. Run with `pnpm --filter @awaz/shared gen`.
import { compileFromFile } from 'json-schema-to-typescript';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const generate = () =>
  compileFromFile(fileURLToPath(new URL('../schema/report.v1.json', import.meta.url)), {
    bannerComment: '// Generated from schema/report.v1.json by scripts/gen-report-type.mjs. Do not edit.',
    ignoreMinAndMaxItems: true,
    style: { singleQuote: true },
  });
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('../src/report/report.gen.ts', import.meta.url), await generate());
}
