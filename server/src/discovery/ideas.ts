import { z } from 'zod';
import { nonBlank, type Ruleset, RulesetIdSchema } from '../rulesets/schema.js';
import { StoreError } from '../store/errors.js';
import { compactName, nameLabel } from '../store/names.js';
import type { Project } from '../store/project-schema.js';
import { budgets, Direction, Mode } from './schema.js';

export const Expansion = z.object({
  mode: Mode.default('quick'),
  rulesetId: RulesetIdSchema,
  families: z
    .array(
      z.object({
        direction: Direction,
        technique: Direction,
        pattern: nonBlank(100).describe(
          'One * for a curated substitution, e.g. "In *" or just "*" for whole names',
        ),
        words: z.array(nonBlank(63)).min(1).max(125),
      }),
    )
    .min(1)
    .max(40),
  offset: z.int().nonnegative().default(0),
  limit: z.int().min(1).max(100).default(50),
});

export function expand(p: Project, r: Ruleset, input: z.infer<typeof Expansion>) {
  const { nameRules, personality } = p.brief.data;
  if (!nameRules.rulesets.includes(r.id))
    throw new StoreError('Ruleset outside the project brief.');
  const overrides = nameRules.overrides;
  const min = overrides?.minLength ?? r.length.min;
  const max = overrides?.maxLength ?? r.length.max;
  const compact = (s: string) => compactName(s).toLowerCase();
  const banned = [
    ...r.filters.bannedWords,
    ...r.filters.bannedPairs,
    ...(overrides?.ban ?? []),
    ...(personality.avoid ?? []),
  ]
    .map(compact)
    .filter(Boolean);
  const required = (overrides?.include ?? []).map(compact);
  const known = new Set(p.names.map((n) => n.label));
  // A custom address still represents an idea the user has already seen.
  for (const entry of p.names) known.add(compact(entry.name));
  const seen = new Set<string>();
  const skipped = { invalid: 0, filtered: 0, existing: 0, duplicate: 0 };
  const drafts = [];
  const count = input.families.reduce((n, f) => n + f.words.length, 0);
  if (count > budgets[input.mode].drafts) throw new StoreError('Draft budget exceeded.');
  for (const f of input.families)
    if (f.pattern.split('*').length !== 2)
      throw new StoreError('Each pattern needs exactly one *.');
  // Interleave families so the first review page covers the full range.
  for (let i = 0; i < Math.max(...input.families.map((f) => f.words.length)); i++) {
    for (const f of input.families) {
      const word = f.words[i];
      if (!word) continue;
      const name = f.pattern.replace('*', () => word).trim();
      let label: string;
      try {
        label = nameLabel(name);
      } catch {
        skipped.invalid++;
        continue;
      }
      if (
        name.length > 63 ||
        label.length < min ||
        label.length > max ||
        (!r.filters.numbers && /\d/.test(label)) ||
        (!r.filters.hyphens && label.includes('-')) ||
        banned.some((b) => label.includes(b)) ||
        required.some((w) => !label.includes(w))
      ) {
        skipped.filtered++;
        continue;
      }
      if (known.has(label)) {
        skipped.existing++;
        continue;
      }
      if (seen.has(label)) {
        skipped.duplicate++;
        continue;
      }
      seen.add(label);
      drafts.push({ name, label, direction: f.direction, technique: f.technique });
    }
  }
  return {
    drafted: count,
    skipped,
    eligible: drafts.length,
    offset: input.offset,
    drafts: drafts.slice(input.offset, input.offset + input.limit),
  };
}

export function overview(p: Project) {
  const choices = p.discovery?.choices ?? [];
  const directions = new Map<
    string,
    {
      names: number;
      registered: number;
      likely_available: number;
      unknown: number;
      preferred: number;
      rejected: number;
      wouldBuy: number;
    }
  >();
  const traits = new Map<string, { positive: number; negative: number }>();
  const index = new Map(p.names.map((n) => [n.label, n]));
  for (const n of p.names) {
    const key = n.direction ?? '(unclassified)';
    const group = directions.get(key) ?? {
      names: 0,
      registered: 0,
      likely_available: 0,
      unknown: 0,
      preferred: 0,
      rejected: 0,
      wouldBuy: 0,
    };
    group.names++;
    for (const check of p.checks[n.label]?.domains ?? []) group[check.status]++;
    directions.set(key, group);
  }
  for (const c of choices) {
    const n = index.get(c.label);
    const group = directions.get(n?.direction ?? '(unclassified)');
    if (!group || c.decision === 'pass') continue;
    const negative = c.decision === 'reject';
    if (negative) group.rejected++;
    else if (c.decision === 'prefer') group.preferred++;
    else group.wouldBuy++;
    for (const key of new Set(c.traits?.map((t) => t.trim().toLowerCase()))) {
      const counts = traits.get(key) ?? { positive: 0, negative: 0 };
      if (negative) counts.negative++;
      else counts.positive++;
      traits.set(key, counts);
    }
  }
  return {
    budgets,
    brief: p.brief,
    shortlist: p.shortlist,
    totalNames: p.names.length,
    recentNames: p.names.slice(-30).map((n) => n.name),
    decisions: choices.length,
    recentChoices: choices.slice(-15),
    traits: Object.fromEntries(traits),
    directions: Object.fromEntries(directions),
  };
}
