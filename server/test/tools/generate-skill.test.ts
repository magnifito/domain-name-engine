import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { RulesetStore } from '../../src/rulesets/store.js';
import type { Runtime } from '../../src/runtime.js';
import { ProjectStore } from '../../src/store/project-store.js';
import { callJson, connectClient } from '../helpers/mcp.js';
import { loadBrief } from '../store/brief-fixture.js';

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'generate-skill-'));
  const projectStore = new ProjectStore(home);
  const checkDomains = vi.fn();
  const client = await connectClient({
    projectStore,
    checkDomains,
    rulesetStore: new RulesetStore(join(home, 'rulesets')),
  } as unknown as Runtime);
  const brief = await loadBrief();
  brief.nameRules.domainPolicy = { tlds: ['com'] };
  const {
    project: { slug },
  } = await projectStore.create(brief, 'Kitchen');
  const call = (tool: string, args: Record<string, unknown> = {}) =>
    callJson(client, tool, { slug, ...args });
  const close = async () => {
    await client.close();
    await rm(home, { recursive: true, force: true });
  };
  return { call, close, checkDomains };
}

describe('generation workflow', () => {
  it('distinguishes local table prices from live availability', async () => {
    const { createRuntime } = await import('../../src/runtime.js');
    const home = await mkdtemp(join(tmpdir(), 'generate-quote-'));
    try {
      const rt = createRuntime({ DOMAIN_ENGINE_HOME: home });
      const result = await rt.registrarQuote(['example.com']);
      expect(result.mode).toBe('table');
      expect(result.liveRegistrars).toEqual([]);
      const entries = result.quotes[0]?.registrars ?? [];
      expect(entries.some((row) => row.priceSource === 'table')).toBe(true);
      for (const row of entries) expect(row.availability).toBeNull();
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });
  it('uses the saved spelling and avoids duplicating a second display form', async () => {
    const { call, close } = await fixture();
    try {
      const answer = await call('project_add_names', {
        names: [
          { name: 'Home Table', label: 'ourtable', rulesetId: 'compound' },
          { name: 'Our Table', rulesetId: 'compound' },
        ],
      });
      expect(answer.data).toMatchObject({
        added: [{ name: 'Home Table', label: 'ourtable' }],
        skipped: [{ name: 'Our Table' }],
      });
      expect(
        (
          await call('project_add_checks', {
            checks: [
              {
                name: 'ourtable',
                kind: 'domain',
                results: [
                  {
                    domain: 'ourtable.com',
                    status: 'unknown',
                    checkedAt: '2026-01-01T10:00:00Z',
                    confidence: 'low',
                    source: 'none',
                  },
                ],
              },
            ],
          })
        ).isError,
      ).toBe(false);
      expect((await call('project_get', { focus: ['ourtable'] })).data).toMatchObject({
        project: {
          names: [{ name: 'Home Table' }],
          checks: { ourtable: { domains: [{ status: 'unknown' }] } },
        },
      });
    } finally {
      await close();
    }
  });
  it('records a comparison without rejecting the runner-up or inferring purchase intent', async () => {
    const { call, close, checkDomains } = await fixture();
    try {
      expect(
        (
          await call('project_add_names', {
            names: ['Home Batch', 'First Bowl'].map((name) => ({
              name,
              rulesetId: 'compound',
              direction: name,
            })),
          })
        ).isError,
      ).toBe(false);
      expect(
        (
          await call('discovery_choose', {
            label: 'homebatch',
            against: 'firstbowl',
            decision: 'prefer',
            traits: ['warm'],
            reason: 'feels warm',
          })
        ).isError,
      ).toBe(false);
      expect((await call('discovery_overview')).data).toMatchObject({
        decisions: 1,
        shortlist: [],
        directions: { 'Home Batch': { preferred: 1, wouldBuy: 0 }, 'First Bowl': { rejected: 0 } },
        traits: { warm: { positive: 1 } },
      });
      expect(checkDomains).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });
});
