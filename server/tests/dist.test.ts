import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";

// Hosts that skip the build step run the committed dist folder, so it must match src.
// If this fails, run `npx tsc` in server/ and commit dist.
const root = resolve(import.meta.dirname, "..");
const { config } = ts.readConfigFile(join(root, "tsconfig.json"), ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root);
const normal = (text: string) => text.replace(/\r\n/g, "\n").replace(/\n?\/\/# sourceMappingURL.*\s*$/, "").trim();

for (const file of readdirSync(join(root, "src"), { recursive: true }).map(String).filter((f) => f.endsWith(".ts") && !f.endsWith(".d.ts"))) {
  test(`dist is up to date: ${file}`, () => {
    const built = join(root, "dist", file.replace(/\.ts$/, ".js"));
    assert.ok(existsSync(built), `${built} is missing`);
    const source = join(root, "src", file);
    const expected = ts.transpileModule(readFileSync(source, "utf8"), { compilerOptions: options, fileName: source }).outputText;
    assert.equal(normal(readFileSync(built, "utf8")), normal(expected));
  });
}
