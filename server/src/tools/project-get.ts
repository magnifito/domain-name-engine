import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { StoreRuntime } from '../store/runtime-part.js';
import { READ_ONLY, recoveryWarning, runStoreTool } from './project-common.js';
import { toolJson } from './result.js';

export function registerProjectGet(server: McpServer, rt: StoreRuntime): void {
  server.registerTool(
    'project_get',
    {
      title: 'Read a naming project',
      description:
        'Read a full project: brief (current version and history), names with ruleset, brief version, score and notes, checks keyed by name label, and shortlist. Also returns paths, including reportFile for report.md. If project.json was damaged, the backup is returned with a warning.',
      inputSchema: {
        slug: z.string().min(1).max(60).describe('Project slug from project_list'),
        focus: z
          .union([z.literal('shortlist'), z.array(z.string().min(1).max(63)).min(1).max(50)])
          .optional()
          .describe(
            'Read only the shortlist or these exact labels with their checks, omitting brief history and queue data',
          ),
      },
      annotations: READ_ONLY,
    },
    async ({ slug, focus }) =>
      runStoreTool(async () => {
        const loaded = await rt.projectStore.get(slug);
        const p = loaded.project;
        const labels = new Set(focus === 'shortlist' ? p.shortlist : focus);
        return toolJson({
          project: focus
            ? {
                ...p,
                briefHistory: undefined,
                discovery: undefined,
                names: p.names.filter((n) => labels.has(n.label)),
                checks: Object.fromEntries(
                  Object.entries(p.checks).filter(([label]) => labels.has(label)),
                ),
              }
            : p,
          ...(focus ? { focus } : {}),
          paths: loaded.paths,
          recoveredFromBackup: loaded.recoveredFromBackup,
          ...recoveryWarning(loaded),
        });
      }),
  );
}
