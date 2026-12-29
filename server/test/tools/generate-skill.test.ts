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
  it('preserves newer evidence across delayed waves and mixed time offsets', async () => {
    const { call, close } = await fixture();
    try {
      await call('project_add_names', { names: [{ name: 'Home Table', rulesetId: 'compound' }] });
      const current = {
        domain: 'hometable.com',
        status: 'registered',
        confidence: 'high',
        source: 'rdap',
        checkedAt: '2026-02-01T09:00:00Z',
      };
      const old = {
        ...current,
        status: 'likely_available',
        checkedAt: '2026-02-01T10:00:00+02:00',
      };
      const save = (results: unknown[]) =>
        call('project_add_checks', { checks: [{ name: 'hometable', kind: 'domain', results }] });
      expect((await save([current, old])).isError).toBe(false);
      expect((await save([old])).isError).toBe(false);
      expect((await save([{ ...old, domain: 'HomeTable.COM.' }])).isError).toBe(false);
      expect((await call('project_get')).data).toMatchObject({
        project: { checks: { hometable: { domains: [current] } } },
      });
      const later = { ...old, checkedAt: '2026-02-01T12:00:00+02:00' };
      await save([{ ...later, domain: 'HomeTable.com' }]);
      expect((await call('project_get')).data).toMatchObject({
        project: { checks: { hometable: { domains: [later] } } },
      });
    } finally {
      await close();
    }
  });
  it('checks the approved bare label once when the suffix completes the brand', async () => {
    const { call, close, checkDomains } = await fixture();
    try {
      const brief = await loadBrief();
      brief.nameRules.domainPolicy = { tlds: ['here'] };
      expect((await call('project_update_brief', { brief })).isError).toBe(false);
      expect(
        (
          await call('project_add_names', {
            names: [{ name: 'Meet Here', label: 'meet', rulesetId: 'user' }],
          })
        ).data,
      ).toMatchObject({ added: [{ name: 'Meet Here', label: 'meet' }] });
      checkDomains.mockResolvedValue([
        {
          domain: 'meet.here',
          status: 'registered',
          confidence: 'high',
          source: 'rdap',
          checkedAt: '2026-01-01T10:00:00Z',
        },
      ]);
      expect(
        (await call('discovery_search', { request: { action: 'start', domains: ['meet.here'] } }))
          .isError,
      ).toBe(false);
      await vi.waitFor(async () =>
        expect((await call('discovery_overview')).data).toMatchObject({
          search: { state: 'complete' },
        }),
      );
      expect(checkDomains).toHaveBeenCalledExactlyOnceWith(['meet.here']);
      expect((await call('project_get', { focus: ['meet'] })).data).toMatchObject({
        project: { checks: { meet: { domains: [{ domain: 'meet.here', status: 'registered' }] } } },
      });
    } finally {
      await close();
    }
  });
  it('does not recycle a saved display name under its default spelling', async () => {
    const { call, close } = await fixture();
    try {
      expect(
        (
          await call('project_add_names', {
            names: [{ name: 'Café Club', label: 'ourcafe', rulesetId: 'user' }],
          })
        ).isError,
      ).toBe(false);
      const result = await call('discovery_expand', {
        rulesetId: 'compound',
        families: [
          {
            direction: 'breakfast',
            technique: 'phrase',
            pattern: '*',
            words: ['Cafe Club', 'CaféClub', 'Our Cafe', 'Toast Club'],
          },
        ],
      });
      expect(result.data).toMatchObject({
        skipped: { existing: 3 },
        drafts: [{ label: 'toastclub' }],
      });
    } finally {
      await close();
    }
  });
  it('compares accented required and banned words in the same form as candidate labels', async () => {
    const { call, close } = await fixture();
    try {
      const brief = await loadBrief();
      brief.nameRules.overrides = { include: ['Café'], ban: ['Crème'] };
      expect((await call('project_update_brief', { brief })).isError).toBe(false);
      const result = await call('discovery_expand', {
        rulesetId: 'compound',
        families: [
          {
            direction: 'breakfast',
            technique: 'phrase',
            pattern: '*',
            words: ['Café Club', 'Cafe Club', 'Creme Cafe', 'Café Crème', 'Tea Club'],
          },
        ],
      });
      expect(result.data).toMatchObject({
        eligible: 1,
        drafts: [{ label: 'cafeclub' }],
        skipped: { filtered: 3, duplicate: 1 },
      });
    } finally {
      await close();
    }
  });
  it('routes evidence by exact label when another display name shadows it', async () => {
    const { call, close } = await fixture();
    try {
      expect(
        (
          await call('project_add_names', {
            names: [
              { name: 'warmbowl', label: 'ourbowl', rulesetId: 'user' },
              { name: 'Warm Bowl', rulesetId: 'compound' },
            ],
          })
        ).data,
      ).toMatchObject({ added: [{ label: 'ourbowl' }, { label: 'warmbowl' }] });
      await call('project_add_notes', {
        notes: [{ name: 'warmbowl', text: 'Approved spelling', kind: 'feedback' }],
      });
      expect(
        (await call('project_shortlist', { mode: 'add', names: ['warmbowl'] })).data,
      ).toMatchObject({ shortlist: ['warmbowl'] });
      expect((await call('project_get')).data).toMatchObject({
        project: { names: [{ notes: [] }, { notes: [{ text: 'Approved spelling' }] }] },
      });
    } finally {
      await close();
    }
  });
  it('pages a stable pool before saving and excludes saved labels on the next wave', async () => {
    const { call, close, checkDomains } = await fixture();
    try {
      const names = ['Warm Bowl', 'Home Table', 'First Bowl', 'Warm Pot'];
      const page = (offset: number) =>
        call('discovery_expand', {
          offset,
          limit: 2,
          rulesetId: 'compound',
          families: [{ direction: 'kitchen', technique: 'phrase', pattern: '*', words: names }],
        });
      expect((await page(0)).data).toMatchObject({
        drafted: 4,
        eligible: 4,
        drafts: [{ label: 'warmbowl' }, { label: 'hometable' }],
      });
      expect((await page(2)).data).toMatchObject({
        drafted: 4,
        eligible: 4,
        drafts: [{ label: 'firstbowl' }, { label: 'warmpot' }],
      });
      expect(
        (
          await call('project_add_names', {
            names: [{ name: 'Home Table', rulesetId: 'compound' }],
          })
        ).isError,
      ).toBe(false);
      expect((await page(0)).data).toMatchObject({
        drafted: 4,
        eligible: 3,
        skipped: { existing: 1 },
        drafts: [{ label: 'warmbowl' }, { label: 'firstbowl' }],
      });
      expect(checkDomains).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });
  it('keeps all advertised generation budgets aligned with the actual server', async () => {
    const { readFile } = await import('node:fs/promises');
    const { budgets } = await import('../../src/discovery/schema.js');
    const instructions = await readFile(
      new URL('../../../skills/generate/SKILL.md', import.meta.url),
      'utf8',
    );
    const actual: Record<string, unknown> = {};
    for (const row of instructions.split('\n')) {
      const cells = row
        .split('|')
        .slice(1, -1)
        .map((value) => value.trim().toLowerCase());
      const [mode, ...values] = cells;
      if (!mode || !Object.hasOwn(budgets, mode)) continue;
      expect(Object.hasOwn(actual, mode)).toBe(false);
      const [directions, drafts, checks, finalists] = values.map((value) =>
        Number(value.replaceAll(',', '').replace(/^up to /u, '')),
      );
      actual[mode] = { directions, drafts, checks, finalists };
    }
    expect(actual).toEqual(budgets);
  });
  it('checks each heading link, including repeats, same-page jumps and cyclic references', async () => {
    const { inspectGenerate } = await import('../../scripts/check-generate.js');
    const { writeFile } = await import('node:fs/promises');
    const root = await mkdtemp(join(tmpdir(), 'generate-anchors-'));
    try {
      const entry = join(root, 'SKILL.md');
      const guide = join(root, 'guide.md');
      const start = '# Start\n[one](guide.md#quick-check)\n[two](guide.md#quick-check-1)';
      const body =
        '## Quick check!\n## Quick check!\n[back](SKILL.md#start)\n[here](#quick%2Dcheck)';
      await writeFile(entry, start);
      await writeFile(guide, body);
      expect(await inspectGenerate(root)).toBe(2);
      await writeFile(entry, start + '\n[bad](guide.md#removed)');
      await expect(inspectGenerate(root)).rejects.toThrow('guide.md#removed');
      await writeFile(entry, start);
      await writeFile(guide, body + '\n~~~md\n## Sample\n~~~\n[bad](#sample)');
      await expect(inspectGenerate(root)).rejects.toThrow('guide.md#sample');
      await writeFile(guide, body.replace('#start', '#renamed'));
      await expect(inspectGenerate(root)).rejects.toThrow('SKILL.md#renamed');
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
  it('rejects broken, unlinked and escaping local resources and tolerates cycles', async () => {
    const { inspectGenerate } = await import('../../scripts/check-generate.js');
    const { mkdir, writeFile } = await import('node:fs/promises');
    const home = await mkdtemp(join(tmpdir(), 'generate-validator-'));
    const root = join(home, 'generate');
    try {
      await mkdir(root);
      const entry = join(root, 'SKILL.md');
      await writeFile(entry, '[reference](guide.md)');
      await expect(inspectGenerate(root)).rejects.toMatchObject({ code: 'ENOENT' });
      await writeFile(join(root, 'guide.md'), '[back](SKILL.md)');
      expect(await inspectGenerate(root)).toBe(2);
      await writeFile(join(root, 'unused.md'), 'orphan');
      await expect(inspectGenerate(root)).rejects.toThrow('Unlinked');
      await writeFile(join(home, 'external.md'), 'external');
      await writeFile(entry, '[outside](../external.md)');
      await expect(inspectGenerate(root)).rejects.toThrow('Outside');
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });
  it('can reach every packaged generation reference and template from the entry point', async () => {
    const { inspectGenerate } = await import('../../scripts/check-generate.js');
    const { fileURLToPath } = await import('node:url');
    const root = fileURLToPath(new URL('../../../skills/generate/', import.meta.url));
    expect(await inspectGenerate(root)).toBeGreaterThan(1);
  });
  it('rejects a mixed-suffix wave atomically before an allowed retry', async () => {
    const { call, close, checkDomains } = await fixture();
    try {
      await call('project_add_names', { names: [{ name: 'Home Table', rulesetId: 'compound' }] });
      const start = (domains: string[]) =>
        call('discovery_search', { request: { action: 'start', domains, mode: 'quick' } });
      expect((await start(['hometable.com', 'hometable.io'])).isError).toBe(true);
      expect(checkDomains).not.toHaveBeenCalled();
      expect((await call('discovery_overview')).data).toMatchObject({ search: null });
      checkDomains.mockResolvedValue([
        {
          domain: 'hometable.com',
          status: 'registered',
          confidence: 'high',
          source: 'rdap',
          checkedAt: '2026-01-01T10:00:00Z',
        },
      ]);
      expect((await start(['hometable.com', 'HOMETABLE.COM'])).isError).toBe(false);
      await vi.waitFor(async () =>
        expect((await call('discovery_overview', { results: 'registered' })).data).toMatchObject({
          search: { state: 'complete', total: 1 },
          results: { total: 1 },
        }),
      );
      expect(checkDomains).toHaveBeenCalledExactlyOnceWith(['hometable.com']);
    } finally {
      await close();
    }
  });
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
