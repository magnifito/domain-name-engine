import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { joinDomain, splitDomain } from '../domain/name.js';
import type { DomainCheck } from '../domain/types.js';
import type { Runtime } from '../runtime.js';
import { StoreError } from '../store/errors.js';
import type { Project } from '../store/project-schema.js';
import { budgets, type SearchQueue } from './schema.js';

export function exactDomains(project: Project, domains: string[]) {
  const labels = new Set(project.names.map((n) => n.label));
  const allowed = project.brief.data.nameRules.domainPolicy?.tlds;
  return [
    ...new Set(
      domains.map((domain) => {
        const { label, tld } = splitDomain(domain);
        if (!labels.has(label))
          throw new StoreError(`Add the exact label before checking ${domain}`);
        if (allowed && !allowed.includes(tld))
          throw new StoreError(`TLD outside project policy: ${tld}`);
        return joinDomain(label, tld);
      }),
    ),
  ];
}

export function progress(q: SearchQueue, active: boolean) {
  const { domains, ...info } = q;
  return {
    ...info,
    state: q.state === 'running' && !active ? 'interrupted' : q.state,
    total: domains.length,
    remaining: domains.length - q.cursor,
  };
}

// One worker per project in this MCP process. Only explicit start/resume initiates network I/O.
export class DiscoveryQueue {
  private active = new Map<string, { id: string; stop: AbortController }>();
  constructor(
    private rt: Pick<Runtime, 'projectStore' | 'checkDomains'>,
    private wait: (ms: number) => Promise<void> = delay,
  ) {}
  status(slug: string, q: SearchQueue) {
    return progress(q, this.active.get(slug)?.id === q.id);
  }

  async control(
    slug: string,
    request:
      | { action: 'start'; domains: string[]; mode: SearchQueue['mode'] }
      | { action: 'resume' | 'cancel' | 'pause'; id: string },
  ) {
    const { result: q, loaded } = await this.rt.projectStore.editDiscovery(slug, (p, at) => {
      p.discovery ??= { choices: [] };
      const discovery = p.discovery;
      const old = discovery.queue;
      if (request.action === 'start') {
        if (old && (old.state === 'running' || old.state === 'paused'))
          throw new StoreError('Resume or cancel the existing search first.');
        const domains = exactDomains(p, request.domains);
        if (!domains.length || domains.length > budgets[request.mode].checks)
          throw new StoreError('Search exceeds the mode budget or has no domains.');
        const next: SearchQueue = {
          id: randomUUID(),
          briefVersion: p.brief.version,
          mode: request.mode,
          domains,
          cursor: 0,
          state: 'running',
          startedAt: at,
          retries: 0,
          chunk: 6,
        };
        discovery.queue = next;
        return next;
      }
      if (!old || request.id !== old.id)
        throw new StoreError('No matching search in this project.');
      if (old.state === 'complete' || old.state === 'cancelled')
        throw new StoreError('Search already finished.');
      if (request.action === 'resume') {
        if (this.active.has(slug))
          throw new StoreError('Worker still active. Wait for the current chunk to finish.');
        if (old.briefVersion !== p.brief.version)
          throw new StoreError('Brief changed. Cancel and rebuild the search.');
        exactDomains(p, old.domains);
        old.state = 'running';
        old.failure = undefined;
      } else old.state = request.action === 'cancel' ? 'cancelled' : 'paused';
      return old;
    });
    if (q.state === 'running') {
      const worker = { id: q.id, stop: new AbortController() };
      this.active.set(slug, worker);
      void this.run(slug, q, worker.stop.signal)
        .catch(async () => {
          if (worker.stop.signal.aborted) return;
          // A failed write leaves the last atomic checkpoint recoverable on explicit resume.
          await this.rt.projectStore
            .editDiscovery(slug, (p) => {
              const live = p.discovery?.queue;
              if (live?.id === q.id && live.state === 'running') {
                live.state = 'paused';
                live.failure = 'Worker failed. Inspect local storage and resume.';
              }
            })
            .catch(() => undefined);
        })
        .finally(() => {
          if (this.active.get(slug) === worker) this.active.delete(slug);
        });
    } else {
      const worker = this.active.get(slug);
      if (worker?.id === q.id) {
        worker.stop.abort();
        this.active.delete(slug);
      }
    }
    return { info: this.status(slug, q), loaded };
  }

  private async lookup(domains: string[], signal: AbortSignal) {
    const results = new Map<string, DomainCheck>();
    let pending = domains;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await this.wait(1000);
      signal.throwIfAborted();
      try {
        const rows = await this.rt.checkDomains(pending);
        for (const row of rows) if (pending.includes(row.domain)) results.set(row.domain, row);
      } catch {
        /* A transport failure is never availability evidence. */
      }
      pending = domains.filter((d) => !results.has(d) || results.get(d)?.status === 'unknown');
      if (!pending.length) return { results, retried: attempt };
    }
    return { results, retried: 1 };
  }

  private async run(slug: string, initial: SearchQueue, signal: AbortSignal) {
    let q = initial;
    let failures = 0;
    while (q.state === 'running') {
      const { project } = await this.rt.projectStore.get(slug);
      const current = project.discovery?.queue;
      if (!current || current.id !== q.id || current.state !== 'running') return;
      if (project.brief.version !== q.briefVersion) {
        await this.control(slug, { action: 'pause', id: q.id });
        return;
      }
      // Amortize full-project writes on fast cache hits. Keep network batches small.
      const started = performance.now();
      const domains: string[] = [];
      const results = new Map<string, DomainCheck>();
      let retried = 0;
      do {
        const offset = q.cursor + domains.length;
        const batch = q.domains.slice(offset, offset + q.chunk);
        const part = await this.lookup(batch, signal);
        domains.push(...batch);
        for (const [domain, row] of part.results) results.set(domain, row);
        retried += part.retried;
      } while (
        !signal.aborted &&
        !retried &&
        q.chunk === 12 &&
        domains.length < 8 * q.chunk &&
        q.cursor + domains.length < q.domains.length &&
        performance.now() - started < 50
      );
      signal.throwIfAborted();
      const rows = domains.map(
        (domain) =>
          results.get(domain) ?? {
            domain,
            status: 'unknown' as const,
            source: 'none' as const,
            confidence: 'low' as const,
            checkedAt: new Date().toISOString(),
            reason: 'No response after two attempts.',
          },
      );
      const unresolved = rows.filter((r) => r.status === 'unknown').length;
      failures = unresolved === rows.length ? failures + 1 : 0;
      const { loaded } = await this.rt.projectStore.addChecks(
        slug,
        rows.map((r) => ({ name: splitDomain(r.domain).label, kind: 'domain', results: [r] })),
        (p) => {
          const live = p.discovery?.queue;
          if (
            signal.aborted ||
            !live ||
            live.id !== q.id ||
            live.cursor !== q.cursor ||
            live.state !== 'running'
          )
            return false;
          if (p.brief.version !== q.briefVersion) {
            live.state = 'paused';
            live.failure = 'Brief changed. Rebuild the search.';
            return false;
          }
          live.cursor += rows.length;
          live.retries += retried;
          live.chunk = retried
            ? Math.max(1, Math.floor(live.chunk / 2))
            : Math.min(12, live.chunk + 2);
          if (live.cursor >= live.domains.length) live.state = 'complete';
          else if (failures >= 3) {
            live.state = 'paused';
            live.failure = 'Three unresolved chunks. Check connectivity before resuming.';
          }
          return true;
        },
      );
      const next = loaded.project.discovery?.queue;
      if (!next || next.id !== q.id || next.cursor === q.cursor) return;
      q = next;
      if (retried && q.state === 'running') await this.wait(1000 * 2 ** failures);
    }
  }
}
