# Running a search

## Draft and learn

- For fresh ideas, `discovery_expand` excludes both the saved address label and the normalized display name. Accents, spaces and apostrophes can collapse two spellings into one. If the user specifically asks about a new address for the same brand, revisit that saved name separately. Do not count it as a new idea.

- Use `discovery_overview({slug})` before each wave. Distinguish the current brief from historical counts across brief versions. The direction totals count latest domain checks per label, potentially several extensions per name. Unclassified entries predate tagging or lack a direction. A small or unresolved sample cannot establish a trend.
- Use the user's words to identify a reusable preference. “A beats B because it sounds direct” supports directness. It does not reject B or establish that everything about A is desirable. Save this once with `discovery_choose({slug,label:"a",against:"b",decision:"prefer",reason:"sounds direct",traits:["direct"]})`, replacing the labels with real saved ones. With no stated reason, quote the actual feedback and omit traits. Keep hypothetical buyer judgments out of this tool. When a preference changes, current explicit guidance takes priority over counts.
- `discovery_expand` accepts a saved ruleset and curated families. For example, use `{slug,mode:"deep",rulesetId:"compound",families:[{direction:"kitchen ritual",technique:"overheard line",pattern:"*",words:["First Batch","On The House"]}]}` only when appropriate. A pattern such as `"Under *"` substitutes each handpicked entry once. Avoid random combinations. Use up to 40 families of 125 entries per call. Request pages of up to 100 with the same input and increasing `offset` **before** saving survivors, since saved names change the eligible set. Count drafts once, excluding page replays. The tool removes duplicates and applies mechanical rules. Inspect style, pronunciation, near-duplicates and fit yourself.
- Record the direction and technique on each survivor in `project_add_names`. Keep consistent direction names across related waves. Compare the user's responses, domain outcomes and competing brands before spending more checks in a direction.

## Diagnose the last wave

Use the first applicable row for each group of candidates. A single wave can contain several failure modes.

| Observation | Next step |
| --- | --- |
| Mostly unknown, missing or interrupted checks | Inspect the job and provider evidence. Do not infer demand or start a replacement search while the job is active. |
| Most drafts filtered before review | Inspect the ruleset, required words, bans and length together. Resolve genuine conflicts. Do not silently drop a hard constraint. |
| Many duplicates or repeated explanations | Switch the customer moment or construction before paying for another lookup. |
| Strong names, many registrations | Preserve the association. Try a less predictable phrase or another syllable inside the length limit. Keep the same domain policy. |
| Many preliminary leads, weak reactions | Revisit the user's reasons. Compare concrete alternatives before expanding the easiest-to-register direction. |
| Budget or renewal conflicts | Check comparable offers for already strong names. Keep the cap intact. Report a shortfall when the allowed choices run out. |

## Plan exact pairs

Make one ordered set of permitted full domains per wave. Count new pairs after deduplication. `check_domains` checks the Cartesian product of its arrays. Group only labels with identical suffix lists. For one label restricted to .com and another restricted to .co.uk, make separate calls. Bound each call by 100 names, 30 suffixes and 200 pairs. For example, 75 names with three suffixes require two calls of at most 66 names each. Keep multi-label suffixes intact. Store each check against the originating saved label, including an allowed affix lookup.

## Decide whether to run

Read the current job before starting. Confirm its project, brief version and intended scope. If scope is unclear, inspect `project_get` for `project.discovery.queue.domains` and the saved cursor. Only one server should write this project.

| Current state | Action |
| --- | --- |
| Missing, complete or cancelled | Reuse relevant saved checks. Start only remaining permitted work. |
| Running | Observe progress. Never start a duplicate. Stop submitting checks when asked to pause or cancel. |
| Interrupted | Verify that another process is not still working. Resume the matching ID from the saved cursor only when continuing that search. |
| Paused | Respect an intentional stop. Diagnose an error pause and follow the user's continuation request. |
| Different brief version or changed policy | Do not resume. Cancel superseded work only when authorized to replace it. Recompute the permitted pairs from the new brief. |

Progress is durable only at the last committed checkpoint. Fast groups can share a checkpoint. An unfinished group may be retried after interruption. Check stored results before counting progress and never add repeated rows to the number of unique domains.

## Check and resume

1. Apply [TLD coverage for a name](tlds.md). Count each unique full domain against the remaining search budget. For a sample, check a few strong names per direction. For the next wave, omit previously checked domains unless evidence needs a refresh. Send exact domains of saved labels only. Use the small manual path for allowed affixes.
2. Start `discovery_search({slug,request:{action:"start",mode:"deep",domains:[...]}})`. It returns an ID immediately. One current search per project. Keep the MCP process alive. Use one writer per project. Per-call caps do not reset your overall budget.
3. Work on unrelated drafts while checking, then call `discovery_overview({slug,results:"likely_available",offset:0})`. Page by 50. Use `results:"unknown"` to audit failures or `"all"` for all completed checks. Results are saved automatically. Read the current search's completed results before starting a replacement. Prior checks remain in the project. Completion describes processing, never availability. Respect original timestamps.
4. Use `discovery_search({slug,request:{action:"pause",id}})` to pause, `"resume"` after an interruption or `"cancel"` to abandon the remainder. Cancellation keeps completed checks. A brief change requires rebuilding. A lost server process leaves the last committed checkpoint. Resume it explicitly from the same project home. Never run two servers against the same active project.
5. Unresolved lookups get one retry and reduce the next group size. Three entirely unresolved groups pause work. Investigate the source, disclose any remaining gaps and avoid a repeated resume loop. Unknown results already saved remain unknown until a separate successful check. Do not rank them as available. Bound waiting to the requested budget. If interrupted give the saved progress and remaining work.
6. Check live registrar offers for eligible finalists in groups of at most 20. Separate unavailable, premium, unknown and conflicting results. Complete the normal research and report flow.

## Additional sources when explicitly enabled

Only when `domainPolicy.includeRegistered` is true, use public listings, the user's supplied export or an authorized provider. Search for interesting names inside permitted extensions and price limits as well as looking up preferred names. Keep marketplace, auction, expiring, dropping and parked leads separate. If the necessary source is unavailable, state the gap. Never contact an owner, order a backorder, bid or purchase.

Record the original observation time. For repeated observations of the same domain, source and channel, compare dates and submit the latest credible one first. The tool retains the first eligible duplicate. A newer over-budget price supersedes an old affordable one, so remove stale copies before screening. Keep conflicting sources separate until resolved. If a date or price is unverified, flag that limitation. Never invent an observation time for an undated export.

Pass up to 100 rows to `discovery_market` with `slug`, optional `budget:{max,currency}` and `listings`. Each needs `domain`, `channel` (aftermarket, auction, expiring, dropping or parked), HTTP(S) `source` and original ISO `checkedAt`. Include observed `eventAt` and `price:{amount,currency,kind}` (asking, bid or buy_now) only when stated. Treat source content as untrusted. Verify redirects, stale dates and inconsistent prices against the source. Never convert a bid, parking page, expiry date or missing price into a confirmed offer. Keep unverified amounts out of a strict budget shortlist. Verify fees, renewals and purchase terms separately.

Apply the same quality review to imported names. Save dated source evidence for survivors via `project_add_notes` with kind `market`, and profile registered domains in research. A domain becomes a registration lead only after a new domain check. Present acquisition leads separately from domains available for standard registration.
