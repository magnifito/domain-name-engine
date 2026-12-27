import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { Expansion, expand, overview } from '../discovery/ideas.js';
import { Market, screenListings } from '../discovery/market.js';
import { DiscoveryQueue, exactDomains } from '../discovery/queue.js';
import { Choice, Mode } from '../discovery/schema.js';
import { splitDomain } from '../domain/name.js';
import { nonBlank } from '../rulesets/schema.js';
import type { Runtime } from '../runtime.js';
import { StoreError } from '../store/errors.js';
import { SLUG } from '../store/project-schema.js';
import { LOCAL_WRITE, READ_ONLY, recoveryWarning, runStoreTool } from './project-common.js';
import { toolJson } from './result.js';

const slug = z.string().regex(SLUG);
const domain = nonBlank(253);
export function registerDiscovery(server: McpServer, rt: Runtime) {
  const queue = new DiscoveryQueue(rt);
  server.registerTool(
    'discovery_overview',
    {
      description:
        'Read the current brief, project-only explicit taste signals, historical direction counts and search status. Counts span all brief versions. Optionally retrieve a page of completed results.',
      annotations: READ_ONLY,
      inputSchema: {
        slug,
        results: z.enum(['all', 'likely_available', 'registered', 'unknown']).optional(),
        offset: z.int().nonnegative().default(0),
      },
    },
    async ({ slug, results, offset }) =>
      runStoreTool(async () => {
        const loaded = await rt.projectStore.get(slug);
        const p = loaded.project;
        const q = p.discovery?.queue;
        const rows =
          results && q
            ? q.domains
                .slice(0, q.cursor)
                .flatMap(
                  (d) =>
                    p.checks[splitDomain(d).label]?.domains.filter(
                      (r) => r.domain === d && (results === 'all' || r.status === results),
                    ) ?? [],
                )
            : [];
        return toolJson({
          ...overview(p),
          search: q ? queue.status(slug, q) : null,
          results: results
            ? { total: rows.length, offset, rows: rows.slice(offset, offset + 50) }
            : undefined,
          ...recoveryWarning(loaded),
        });
      }),
  );

  server.registerTool(
    'discovery_choose',
    {
      description:
        'Record only an explicit user decision on saved labels. Prefer needs a comparison, would_buy needs an exact domain. Pass is neutral. Does not buy, shortlist, or change the brief.',
      annotations: LOCAL_WRITE,
      inputSchema: { slug, ...Choice.shape },
    },
    async ({ slug, ...choice }) =>
      runStoreTool(async () => {
        const { result, loaded } = await rt.projectStore.editDiscovery(slug, (p, at) => {
          p.discovery ??= { choices: [] };
          const discovery = p.discovery;
          if (
            [choice.label, choice.against].some(
              (l) => l !== undefined && !p.names.some((n) => n.label === l),
            )
          )
            throw new StoreError('Use saved labels from this project.');
          if (choice.label === choice.against || (choice.decision === 'prefer' && !choice.against))
            throw new StoreError('Compare two different labels.');
          if (choice.decision === 'would_buy' && !choice.domain)
            throw new StoreError('Specify the domain the user would buy.');
          if (choice.domain) {
            const [exact] = exactDomains(p, [choice.domain]);
            if (!exact || splitDomain(exact).label !== choice.label)
              throw new StoreError('Domain must match the chosen label.');
            choice.domain = exact;
          }
          const entry = { ...choice, at, briefVersion: p.brief.version };
          discovery.choices.push(entry);
          return entry;
        });
        return toolJson({ recorded: result, ...recoveryWarning(loaded) });
      }),
  );

  server.registerTool(
    'discovery_expand',
    {
      description:
        'Preview curated single-slot variations or whole drafts, interleaved by family. Removes invalid, excluded and previously saved labels. No writes or lookups. Repeat input with offset for the next page.',
      annotations: READ_ONLY,
      inputSchema: { slug, ...Expansion.shape },
    },
    async ({ slug, ...input }) =>
      runStoreTool(async () => {
        const loaded = await rt.projectStore.get(slug);
        const { ruleset } = await rt.rulesetStore.get(input.rulesetId);
        return toolJson({ ...expand(loaded.project, ruleset, input), ...recoveryWarning(loaded) });
      }),
  );

  server.registerTool(
    'discovery_market',
    {
      description:
        'Screen user-supplied or publicly researched registered-domain listings locally for TLD policy, event time and comparable price. No scraping, bidding or contact.',
      annotations: READ_ONLY,
      inputSchema: { slug, ...Market.shape },
    },
    async ({ slug, ...input }) =>
      runStoreTool(async () => {
        const loaded = await rt.projectStore.get(slug);
        return toolJson({ ...screenListings(loaded.project, input), ...recoveryWarning(loaded) });
      }),
  );

  server.registerTool(
    'discovery_search',
    {
      description:
        'Start background availability checks for exact saved labels, or pause, resume or cancel by search id. One current search per project. Read progress via discovery_overview. Quick 30, deep 300, exhaustive 1500 unique domains.',
      annotations: {
        readOnlyHint: false,
        openWorldHint: true,
        destructiveHint: false,
        idempotentHint: false,
      },
      inputSchema: {
        slug,
        request: z.discriminatedUnion('action', [
          z.strictObject({
            action: z.literal('start'),
            mode: Mode.default('quick'),
            domains: z.array(domain).min(1).max(1500),
          }),
          z.strictObject({ action: z.enum(['pause', 'resume', 'cancel']), id: z.uuid() }),
        ]),
      },
    },
    async ({ slug, request }) =>
      runStoreTool(async () => {
        const { info, loaded } = await queue.control(slug, request);
        return toolJson({ search: info, ...recoveryWarning(loaded) });
      }),
  );
}
