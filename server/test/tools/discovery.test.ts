import { EventEmitter, once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiscoveryQueue } from '../../src/discovery/queue.js';
import { budgets } from '../../src/discovery/schema.js';
import type { DomainCheck } from '../../src/domain/types.js';
import { RulesetStore } from '../../src/rulesets/store.js';
import type { Runtime } from '../../src/runtime.js';
import { ProjectStore } from '../../src/store/project-store.js';
import { callJson, connectClient } from '../helpers/mcp.js';
import { loadBrief } from '../store/brief-fixture.js';

const cleanup: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const fn of cleanup.splice(0)) await fn();
});
const at = '2026-01-01T10:00:00.000Z';
function response(domain: string): DomainCheck {
  return { domain, status: 'likely_available', source: 'rdap', confidence: 'high', checkedAt: at };
}
async function setup(count = 2) {
  const home = await mkdtemp(join(tmpdir(), 'dne-discovery-'));
  const store = new ProjectStore(home);
  const check = vi.fn(async (domains: string[]): Promise<DomainCheck[]> => domains.map(response));
  const rt = {
    projectStore: store,
    rulesetStore: new RulesetStore(join(home, 'rulesets')),
    checkDomains: check,
  } as unknown as Runtime;
  const client = await connectClient(rt);
  cleanup.push(async () => {
    await client.close();
    await rm(home, { recursive: true, force: true });
  });
  const brief = await loadBrief();
  brief.nameRules.domainPolicy = { tlds: ['com'] };
  const {
    project: { slug },
  } = await store.create(brief, 'Kitchen');
  const names = Array.from({ length: count }, (_, i) => ({
    name: `Kitchen${i}`,
    rulesetId: 'user',
    direction: i % 2 ? 'prep' : 'comfort',
  }));
  await store.addNames(slug, names, new Map());
  const domains = names.map((n) => `${n.name.toLowerCase()}.com`);
  const call = (tool: string, params: Record<string, unknown> = {}) =>
    callJson(client, `discovery_${tool}`, { slug, ...params });
  const get = async () => (await store.get(slug)).project;
  const job = async () => (await get()).discovery?.queue;
  const queue = new DiscoveryQueue(rt, async () => {});
  return { call, check, rt, store, slug, get, job, domains, brief, queue };
}
describe('discovery tools', () => {
  it('reads just the selected names and their checks without publishing project history', async () => {
    const { rt, slug, store, domains } = await setup();
    const client = await connectClient(rt);
    try {
      await store.addChecks(
        slug,
        domains.map((domain) => ({
          name: domain.split('.')[0] ?? '',
          kind: 'domain',
          results: [response(domain)],
        })),
      );
      const read = await callJson(client, 'project_get', { slug, focus: ['kitchen1'] });
      expect(read.data).toMatchObject({
        focus: ['kitchen1'],
        project: {
          names: [{ label: 'kitchen1' }],
          checks: { kitchen1: { domains: [response('kitchen1.com')] } },
        },
      });
      expect(read.text).not.toContain('kitchen0');
      expect(read.text).not.toContain('briefHistory');
      expect(
        (await callJson(client, 'project_get', { slug, focus: 'shortlist' })).data,
      ).toMatchObject({ project: { names: [], checks: {} } });
    } finally {
      await client.close();
    }
  });
  it('retries only unresolved results while preserving the original resolved evidence', async () => {
    const { queue, slug, domains, check, get, job } = await setup();
    check.mockImplementationOnce(async (d) =>
      d.map((domain, i) =>
        i === 0 ? response(domain) : { ...response(domain), status: 'unknown' },
      ),
    );
    await queue.control(slug, { action: 'start', mode: 'quick', domains });
    await vi.waitFor(async () => expect((await job())?.state).toBe('complete'));
    expect(check.mock.calls.map(([d]) => d)).toEqual([domains, domains.slice(1)]);
    expect((await get()).checks.kitchen0?.domains[0]).toEqual(response('kitchen0.com'));
  });
  it('pauses and resumes the same job with no late results or extra retries from the old worker', async () => {
    const { queue, slug, domains, check, job, get } = await setup();
    let release = () => {};
    check.mockImplementationOnce(async () => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return [];
    });
    const { info } = await queue.control(slug, { action: 'start', mode: 'quick', domains });
    await vi.waitFor(() => expect(check).toHaveBeenCalled());
    await queue.control(slug, { action: 'pause', id: info.id });
    expect((await job())?.state).toBe('paused');
    await queue.control(slug, { action: 'resume', id: info.id });
    release();
    await vi.waitFor(async () => expect((await job())?.state).toBe('complete'));
    expect(check).toHaveBeenCalledTimes(2);
    expect((await get()).checks.kitchen1?.domains[0]).toEqual(response('kitchen1.com'));
  });
  it('learns explicit project-only preferences, keeps comparisons neutral for the other name and never shortlists', async () => {
    const { call, store, brief, get } = await setup();
    const choice = {
      label: 'kitchen0',
      against: 'kitchen1',
      decision: 'prefer',
      reason: 'sounds warm',
      traits: ['Warm', 'warm'],
    };
    expect((await call('choose', choice)).isError).toBe(false);
    expect(
      (await call('choose', { ...choice, decision: 'would_buy', domain: 'kitchen1.com' })).isError,
    ).toBe(true);
    expect(
      (await call('choose', { ...choice, decision: 'would_buy', domain: 'kitchen0.com' })).isError,
    ).toBe(false);
    expect(
      (await call('choose', { ...choice, decision: 'reject', traits: ['formal'] })).isError,
    ).toBe(false);
    expect((await call('choose', { ...choice, decision: 'pass' })).isError).toBe(false);
    expect((await call('overview')).data).toMatchObject({
      traits: { warm: { positive: 2, negative: 0 }, formal: { negative: 1 } },
      directions: { comfort: { preferred: 1, wouldBuy: 1, rejected: 1 }, prep: { rejected: 0 } },
      decisions: 4,
    });
    const other = await store.create(brief, 'Second');
    expect((await call('overview', { slug: other.project.slug })).data).toMatchObject({
      traits: {},
      decisions: 0,
    });
    expect((await get()).shortlist).toEqual([]);
  });
  it('interleaves patterns, honors project constraints and drops duplicates across storage and drafts', async () => {
    const { call, store, slug, check } = await setup();
    await store.addNames(slug, [{ name: 'Home Table', rulesetId: 'compound' }], new Map());
    const f = {
      direction: 'home',
      technique: 'phrase',
      pattern: 'Home *',
      words: ['Table', 'Spoon', 'Chef', 'Diet', '1', '-pot', 'Windows', 'Star', '@'],
    };
    const args = {
      rulesetId: 'compound',
      families: [f, { ...f, pattern: '*', words: ['Warm Bowl', 'HOME SPOON'] }],
    };
    expect((await call('expand', args)).data).toMatchObject({
      drafted: 11,
      eligible: 3,
      skipped: { invalid: 1, duplicate: 1, filtered: 5, existing: 1 },
      drafts: [{ label: 'warmbowl' }, { label: 'homespoon' }, { label: 'homestar' }],
    });
    expect((await call('expand', { ...args, offset: 1, limit: 1 })).data).toMatchObject({
      drafts: [{ label: 'homespoon' }],
    });
    expect((await call('expand', { ...args, rulesetId: 'premium' })).isError).toBe(true);
    expect((await call('expand', { ...args, families: [{ ...f, pattern: '* *' }] })).isError).toBe(
      true,
    );
    expect(check).not.toHaveBeenCalled();
  });
  it('handles 5000 drafts without returning a full inventory', async () => {
    const { call } = await setup();
    const families = Array.from({ length: 40 }, (_, i) => ({
      direction: `idea${i}`,
      technique: 'word',
      pattern: '*',
      words: Array.from(
        { length: 125 },
        (_, j) =>
          `Sun${String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26), 97 + Math.floor(j / 26), 97 + (j % 26))}`,
      ),
    }));
    const args = { families, rulesetId: 'compound', offset: 4998 };
    expect((await call('expand', args)).isError).toBe(true);
    expect((await call('expand', { ...args, mode: 'exhaustive' })).data).toMatchObject({
      eligible: 5000,
      drafted: 5000,
      drafts: [{}, {}],
    });
  });
  it('screens dated listings only after opt-in and separates uncertain prices', async () => {
    const { call, check, brief, store, slug } = await setup();
    const row = {
      domain: 'garden.com',
      channel: 'aftermarket',
      source: 'https://example.org/sale',
      checkedAt: at,
      price: { amount: 50, currency: 'USD', kind: 'buy_now' },
    };
    const args = {
      budget: { max: 60, currency: 'USD' },
      listings: [
        row,
        row,
        { ...row, domain: 'garden.io' },
        { ...row, domain: 'late.com', eventAt: at },
        { ...row, domain: 'up.com', price: { ...row.price, amount: 80 } },
        { ...row, domain: 'bid.com', price: { ...row.price, kind: 'bid' } },
        { ...row, domain: 'euro.com', price: { ...row.price, currency: 'EUR' } },
      ],
    };
    expect((await call('market', args)).isError).toBe(true);
    brief.nameRules.domainPolicy = { tlds: ['com'], includeRegistered: true };
    await store.updateBrief(slug, brief);
    expect((await call('market', args)).data).toMatchObject({
      excluded: { overBudget: 1, outdated: 1, duplicate: 1, policy: 1 },
      screened: [
        { budgetStatus: 'within_listed_price' },
        { budgetStatus: 'unverified' },
        { budgetStatus: 'unverified' },
      ],
    });
    expect(check).not.toHaveBeenCalled();
  });
  it('runs through MCP, validates before lookup and preserves timestamps on re-use', async () => {
    const { call, domains, check, job } = await setup();
    for (const d of ['missing.com', 'kitchen0.net', 'getkitchen0.com'])
      expect((await call('search', { request: { action: 'start', domains: [d] } })).isError).toBe(
        true,
      );
    const result = await call('search', {
      request: { action: 'start', domains: [...domains, 'Kitchen0.COM'] },
    });
    expect(result.data).toMatchObject({ search: { total: 2, state: 'running' } });
    await vi.waitFor(async () => expect((await job())?.state).toBe('complete'));
    expect(check).toHaveBeenCalledExactlyOnceWith(domains);
    expect((await call('overview', { results: 'likely_available', offset: 1 })).data).toMatchObject(
      {
        search: { remaining: 0 },
        results: { total: 2, rows: [response('kitchen1.com')] },
        directions: { prep: { likely_available: 1 } },
      },
    );
  });
  it('cancels without committing a late response and rejects duplicate starts', async () => {
    const { queue, slug, check, domains, get } = await setup();
    let release = () => {};
    check.mockImplementationOnce(async (d) => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return d.map(response);
    });
    const { info } = await queue.control(slug, { action: 'start', mode: 'quick', domains });
    await vi.waitFor(() => expect(check).toHaveBeenCalled());
    await expect(queue.control(slug, { action: 'start', mode: 'quick', domains })).rejects.toThrow(
      'Resume or cancel',
    );
    await queue.control(slug, { action: 'cancel', id: info.id });
    release();
    await vi.waitFor(async () => expect((await get()).discovery?.queue?.state).toBe('cancelled'));
    expect((await get()).checks).toEqual({});
  });
  it('backs off after unresolved groups, saves unknowns and resumes only unfinished work after restart', async () => {
    const { queue, rt, check, job, get, domains, slug, store } = await setup(20);
    const checkpoints = new EventEmitter();
    const save = store.addChecks.bind(store);
    vi.spyOn(store, 'addChecks').mockImplementation(async (...args) => {
      const saved = await save(...args);
      const state = saved.loaded.project.discovery?.queue?.state;
      if (state) checkpoints.emit(state);
      return saved;
    });
    check.mockRejectedValue(new Error('offline'));
    const paused = once(checkpoints, 'paused');
    const { info } = await queue.control(slug, { action: 'start', mode: 'quick', domains });
    await paused;
    expect(await job()).toMatchObject({
      state: 'paused',
      cursor: 10,
      retries: 3,
      failure: expect.stringContaining('unresolved'),
    });
    expect(check.mock.calls.map(([d]) => d.length)).toEqual([6, 6, 3, 3, 1, 1]);
    expect((await get()).checks.kitchen0?.domains[0]?.status).toBe('unknown');
    await rt.projectStore.editDiscovery(slug, (p) => {
      if (p.discovery?.queue) p.discovery.queue.state = 'running';
    });
    const restarted = new DiscoveryQueue(rt);
    const q = await job();
    if (!q) throw new Error('Missing checkpoint');
    expect(restarted.status(slug, q)).toMatchObject({ state: 'interrupted', cursor: 10 });
    check.mockReset().mockImplementation(async (d) => d.map(response));
    const complete = once(checkpoints, 'complete');
    await restarted.control(slug, { action: 'resume', id: info.id });
    await complete;
    expect(await job()).toMatchObject({ state: 'complete', cursor: 20 });
    expect(check.mock.calls.flatMap(([d]) => d)).toEqual(domains.slice(10));
  });
  it('pauses if the brief changes in flight and refuses stale resume', async () => {
    const { queue, slug, domains, store, brief, check, job, get } = await setup();
    check.mockImplementationOnce(async (d) => {
      await store.updateBrief(slug, brief);
      return d.map(response);
    });
    const { info } = await queue.control(slug, { action: 'start', domains, mode: 'quick' });
    await vi.waitFor(async () => expect((await job())?.state).toBe('paused'));
    await expect(queue.control(slug, { action: 'resume', id: info.id })).rejects.toThrow(
      'Brief changed',
    );
    expect((await get()).checks).toEqual({});
  });
  it.each(['quick', 'deep', 'exhaustive'] as const)(
    'enforces the %s limit and completes the full synthetic queue',
    async (mode) => {
      const count = budgets[mode].checks;
      const { queue, slug, domains, check, job, store, get } = await setup(count + 1);
      const save = store.addChecks.bind(store);
      let complete = false;
      vi.spyOn(store, 'addChecks').mockImplementation(async (...args) => {
        const saved = await save(...args);
        complete = saved.loaded.project.discovery?.queue?.state === 'complete';
        return saved;
      });
      await expect(queue.control(slug, { action: 'start', mode, domains })).rejects.toThrow(
        'budget',
      );
      await queue.control(slug, { action: 'start', mode, domains: domains.slice(0, count) });
      await vi.waitFor(() => expect(complete).toBe(true), {
        timeout: 30000,
        interval: 100,
      });
      expect(await job()).toMatchObject({ state: 'complete', cursor: count });
      expect(check.mock.calls.every(([batch]) => batch.length <= 12)).toBe(true);
      expect(store.addChecks).toHaveBeenCalled();
      const sizes = vi.mocked(store.addChecks).mock.calls.map(([, batch]) => batch.length);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(96);
      expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(count);
      expect(Object.keys((await get()).checks)).toHaveLength(count);
      expect(check.mock.calls.flatMap(([d]) => d)).toEqual(domains.slice(0, count));
    },
    35000,
  );
});
