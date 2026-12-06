import ts from 'typescript';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const assertions = [];
for (const file of readdirSync(root, { recursive: true }).filter(file => file.endsWith('.test.mjs')).sort()) {
  const source = ts.createSourceFile(file, readFileSync(join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  let testName;
  function visit(node) {
    const enclosingTest = testName;
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'test') {
      testName = node.arguments[0]?.text;
    }
    if (ts.isCallExpression(node) && /^assert\./.test(node.expression.getText(source))) {
      const text = node.getText(source);
      const choice = /\.(action|decision|mode|selected|zone|point|destination|goal|aimZone|aimPoint|watchPoint|opportunityId|executePhase)\b/.test(text);
      const threshold = /\b(seed|pct|rate|ratio)\b/i.test(text);
      if (choice || threshold) {
        assertions.push({
          file: relative(process.cwd(), join(root, file)).replaceAll('\\', '/'),
          line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
          test: testName,
          review: choice ? 'choice or strict state assertion' : 'sample or threshold assertion',
          assertion: text,
        });
      }
    }
    ts.forEachChild(node, visit);
    testName = enclosingTest;
  }
  visit(source);
}
const authoredPointCandidates = readFileSync(join(root, 'fps/fpsLiveSimulation.ts'), 'utf8')
  .split(/\r?\n/)
  .flatMap((text, index) => /\.(entries|holds|control|window|splits|staging|retakeEntrances|retakeStaging|postPlant|underpass)\b/.test(text)
    ? [{ line: index + 1, source: text.trim() }] : []);
process.stdout.write(JSON.stringify({
  description: 'Review candidates. Strict physics, rendering and rule assertions require preservation.',
  assertionCount: assertions.length,
  fileCount: new Set(assertions.map(row => row.file)).size,
  assertions,
  authoredPointCandidates,
}, null, 2) + '\n');
