import { z } from 'zod';
import { nonBlank } from '../rulesets/schema.js';

export const budgets = {
  quick: { directions: 6, drafts: 100, checks: 30, finalists: 5 },
  deep: { directions: 20, drafts: 1000, checks: 300, finalists: 10 },
  exhaustive: { directions: 40, drafts: 5000, checks: 1500, finalists: 25 },
};
export const Mode = z.enum(['quick', 'deep', 'exhaustive']);
export const Direction = nonBlank(80);
const iso = z.iso.datetime({ offset: true });
export const Choice = z.object({
  label: nonBlank(63),
  against: nonBlank(63).optional(),
  decision: z.enum(['prefer', 'reject', 'would_buy', 'pass']),
  reason: nonBlank(500),
  traits: z
    .array(nonBlank(60))
    .max(6)
    .optional()
    .describe('Only qualities the user explicitly cited, e.g. short, gentle rhythm'),
  domain: nonBlank(253).optional().describe('Exact domain for a would_buy decision'),
});
const Queue = z.object({
  id: z.uuid(),
  mode: Mode,
  briefVersion: z.int().positive(),
  domains: z.array(nonBlank(253)).min(1).max(1500),
  cursor: z.int().nonnegative(),
  state: z.enum(['running', 'paused', 'complete', 'cancelled']),
  startedAt: iso,
  failure: nonBlank(300).optional(),
  retries: z.int().nonnegative(),
  chunk: z.int().min(1).max(12),
});
export type SearchQueue = z.infer<typeof Queue>;
export const Discovery = z.object({
  choices: z.array(Choice.extend({ at: iso, briefVersion: z.int().positive() })),
  queue: Queue.optional(),
});
