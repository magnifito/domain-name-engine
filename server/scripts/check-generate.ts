import { readdir, readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function inspectGenerate(folder: string) {
  const root = await realpath(folder);
  const seen = new Set<string>();
  const assets = await readdir(root, { recursive: true });
  async function visit(path: string): Promise<void> {
    const target = await realpath(path);
    const name = relative(root, target);
    if (name === '..' || name.startsWith('..' + sep) || isAbsolute(name))
      throw new Error('Outside generate: ' + name);
    if (seen.has(name)) return;
    seen.add(name);
    const body = await readFile(target, 'utf8');
    for (const link of body.matchAll(/\]\(([^)\s]+)\)/gu)) {
      const url = link[1] ?? '';
      if (/^(?:https?:|#)/u.test(url)) continue;
      const local = decodeURIComponent(url.split('#')[0] ?? '');
      if (local.endsWith('.md')) await visit(resolve(dirname(target), local));
    }
  }
  await visit(resolve(root, 'SKILL.md'));
  const missed = assets.filter((name) => name.endsWith('.md') && !seen.has(name));
  if (missed.length) throw new Error('Unlinked resources: ' + missed.join(', '));
  return seen.size;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const root = fileURLToPath(new URL('../../skills/generate/', import.meta.url));
  console.log('Reachable generation resources', await inspectGenerate(root));
}
