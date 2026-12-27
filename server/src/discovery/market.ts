import { z } from 'zod';
import { joinDomain, splitDomain, ValidationError } from '../domain/name.js';
import { StoreError } from '../store/errors.js';
import type { Project } from '../store/project-schema.js';

const currency = z.string().regex(/^[A-Z]{3}$/);
export const Market = z.object({
  budget: z.object({ currency, max: z.number().nonnegative() }).optional(),
  listings: z
    .array(
      z.object({
        domain: z.string().min(3).max(253),
        channel: z.enum(['aftermarket', 'auction', 'expiring', 'dropping', 'parked']),
        source: z.url({ protocol: /^https?$/ }).max(1000),
        checkedAt: z.iso.datetime({ offset: true }),
        eventAt: z.iso.datetime({ offset: true }).optional(),
        price: z
          .object({
            amount: z.number().nonnegative(),
            currency,
            kind: z.enum(['asking', 'bid', 'buy_now']),
          })
          .optional(),
      }),
    )
    .min(1)
    .max(100),
});

export function screenListings(p: Project, input: z.infer<typeof Market>, now = Date.now()) {
  const policy = p.brief.data.nameRules.domainPolicy;
  if (!policy?.includeRegistered)
    throw new StoreError('Registered-domain research is disabled for this project.');
  const screened = [];
  const seen = new Set<string>();
  const excluded = { invalid: 0, policy: 0, duplicate: 0, outdated: 0, overBudget: 0 };
  for (const row of input.listings) {
    let domain: string;
    try {
      const { label, tld } = splitDomain(row.domain);
      if (policy.tlds && !policy.tlds.includes(tld)) {
        excluded.policy++;
        continue;
      }
      domain = joinDomain(label, tld);
    } catch (e) {
      if (!(e instanceof ValidationError)) throw e;
      excluded.invalid++;
      continue;
    }
    if (Date.parse(row.checkedAt) > now || (row.eventAt && Date.parse(row.eventAt) <= now)) {
      excluded.outdated++;
      continue;
    }
    const { price } = row;
    const comparable = input.budget && price?.currency === input.budget.currency;
    if (comparable && price && input.budget && price.amount > input.budget.max) {
      excluded.overBudget++;
      continue;
    }
    const key = `${domain} ${row.source} ${row.channel}`;
    if (seen.has(key)) {
      excluded.duplicate++;
      continue;
    }
    seen.add(key);
    screened.push({
      ...row,
      domain,
      budgetStatus: !input.budget
        ? 'unspecified'
        : comparable && price?.kind !== 'bid'
          ? 'within_listed_price'
          : 'unverified',
    });
  }
  return {
    screened,
    excluded,
    note: 'Imported leads only. Recheck source, ownership, price, fees, renewal and event timing. No purchase availability or drop is confirmed.',
  };
}
