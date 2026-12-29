import { readdir, readFile, realpath } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The skill uses ATX headings and inline Markdown links. Fenced examples are inert.
function prose(body: string) {
  let fence = '';
  return body
    .split(/\r?\n/u)
    .filter((line) => {
      const marker = /^ {0,3}(`{3,}|~{3,})/u.exec(line)?.[1];
      if (fence) {
        if (marker?.startsWith(fence) && line.trim() === marker) fence = '';
        return false;
      }
      if (marker) fence = marker;
      return !marker;
    })
    .join('\n');
}

function headingIds(body: string) {
  const ids = new Set<string>();
  for (const match of body.matchAll(/^ {0,3}#{1,6}[ \t]+(.+)$/gmu)) {
    const base = (match[1] ?? '')
      .replace(/[ \t]+#+[ \t]*$/u, '')
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '')
      .replaceAll(' ', '-');
    let id = base;
    for (let n = 1; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
  }
  return ids;
}

export async function inspectGenerate(folder: string) {
  const root = await realpath(folder);
  const seen = new Map<string, Set<string>>();
  const assets = await readdir(root, { recursive: true });
  async function visit(path: string, fragment = '', from = ''): Promise<void> {
    const target = await realpath(path);
    const name = relative(root, target);
    if (name === '..' || name.startsWith('..' + sep) || isAbsolute(name))
      throw new Error('Outside generate: ' + name);
    const cached = seen.get(name);
    const body = cached ? '' : prose(await readFile(target, 'utf8'));
    const ids = cached ?? headingIds(body);
    if (fragment && !ids.has(fragment))
      throw new Error(`Missing heading: ${name}#${fragment} (linked from ${from})`);
    if (cached) return;
    seen.set(name, ids);
    for (const link of body.matchAll(/\]\(([^)\s]+)\)/gu)) {
      const url = link[1] ?? '';
      if (/^https?:/iu.test(url)) continue;
      const [file = '', hash = ''] = url.split('#', 2);
      const local = decodeURIComponent(file);
      if (!local || local.endsWith('.md'))
        await visit(
          local ? resolve(dirname(target), local) : target,
          decodeURIComponent(hash),
          name,
        );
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
