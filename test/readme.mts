// Joins the examples of README.md with test/shapes, for tsc to check.
import fs from 'node:fs';
import path from 'node:path';
import { shapes } from './tsc.mts';

const names = ['nested', 'capsule'];
if (shapes.length !== names.length) throw new Error('Examples changed');
const directory = path.join(import.meta.dirname, '.tmp');
fs.mkdirSync(directory, { recursive: true });
names.forEach((name, i) => {
  const cases = fs.readFileSync(
    path.join(import.meta.dirname, 'shapes', `${name}.ts`),
    'utf8',
  );
  fs.writeFileSync(
    path.join(directory, `${name}.ts`),
    `${shapes[i]}\n${cases}\nexport {};\n`,
  );
});
