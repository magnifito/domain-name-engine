---
name: generate
description: Use when a saved naming project needs fresh names, variants of a favorite, feedback on prior ideas or creative-only drafts. Route new briefs to brief and full searches to find-domain. Skip standalone domain checks and finalist reports.
---

# Generate

Find names worth owning. The agent supplies creative judgment. The server stores project evidence, filters drafts and checks domains. Keep editorial judgment separate from availability and legal clearance.

## Route first

- New names or another wave for a saved brief → continue here. Resolve an ambiguous project before writes or external calls.
- Feedback alone → apply the [decision rules](references/decisions.md) and stop. A preference does not request new names or checks. For “more like this” use the [follow-up guide](references/techniques.md#follow-up-requests).
- New project or lasting change → use `brief` to confirm and merge it. Use `find-domain` to coordinate an end-to-end search.
- Existing shortlist only → use `research`, `language-check` or `report` as appropriate. For a standalone availability or price question use only the requested lookup.

Apply these limits throughout, even when a later step normally saves evidence.

- **No saving** skips every project write, feedback operation and background job. Use direct checks only when permitted. They can populate a cache. For zero disk writes, skip those checks too and explain the gap.
- **Creative only** skips external checks, quotes and research. Make no availability claims. For explicitly requested bare names give only names. Otherwise label the batch unchecked once. A request for available names in a compact format still needs evidence.

## Load and calibrate

1. Resolve the saved slug from context or `project_list`. Read `discovery_overview`, then `ruleset_get` for the selected rulesets. Use `project_get` for full history or `focus` with up to 50 exact labels for targeted notes and checks. Surface recovery warnings. Without discovery tools use the full project and small direct batches. Disclose reduced coverage.
2. Keep the product truth, audience, tone, `positioning.emotionalPromise`, `nameRules.creativeGuidance`, references, domain policy, shortlist and rejection reasons in view. Separate shipped capabilities from ambitions. Avoid imitating benchmarks or disguising rejected ideas under new spellings.
3. Apply the latest feedback using [decision rules](references/decisions.md). Use only this project's preferences unless asked to transfer them. “Give me more” calls for fresh ideas. Preserve the quality the user liked and change the route to it. If the direction is unclear after a rejection, offer two contrasting associations and “neither”. Ask which is closer and why.

## Pick a budget

Default to quick. Broad work uses deep. Maximum coverage uses exhaustive. Count all waves, samples and agents together. Apply smaller user ceilings first. A requested finalist count overrides only the suggested list size.

| Mode | Directions | Raw drafts | Unique domains | Recommended |
| --- | ---: | ---: | ---: | ---: |
| Quick | 6 | 100 | 30 | up to 5 |
| Deep | 20 | 1,000 | 300 | up to 10 |
| Exhaustive | 40 | 5,000 | 1,500 | up to 25 |

For multiple waves use the [private worksheet](templates/review.md). Before scheduling work, [check for an existing search](references/discovery.md#decide-whether-to-run). Stop early when the quality threshold is met or no productive route remains.

## Draft and judge

Use [creative techniques](references/techniques.md) for distinct starting points, worked examples, independent drafting and blind review. For quick work try 4–6 associations and 30–60 private drafts within budget, fewer for narrow requests. For deeper work pool independent perspectives in waves under one coordinator.

1. Trace one customer action to the visible result. Identify the handoff, the mistake avoided or the words someone might say. Capture intuitive answers, then put them away.
2. In a second pass set aside overused vocabulary, metaphors and sounds, keeping required terms. Find a practitioner detail with broader meaning for a buyer. Vary association and construction independently. Keep temporary exclusions out of the brief.
3. Use `discovery_expand` to [page through curated variations](references/discovery.md#draft-and-learn) when available. Avoid random prefix and suffix grids. Cluster by root, sound and promise. If explanations are interchangeable, keep the strongest expression and [change the source of the idea](references/techniques.md#when-the-names-all-sound-alike).
4. Enforce the selected ruleset, project overrides and domain policy. Require a valid 1–63 character ASCII label with lowercase letters, permitted digits and internal hyphens only. Apply length limits, required words, banned pairs, banned words and `personality.avoid` including compounds. Style weights are preferences. Resolve incompatible constraints through `brief` instead of mislabeling a strategy.
5. Blind review before checking. Would you recommend the name without knowing availability? Test meaning, emotional fit, credibility, category distinctiveness, pronunciation in target languages, spelling from hearing and recall. Drop strained explanations, obvious imitations, filler and unmotivated coinages. Give each survivor a concrete association, reason to choose it and main risk.
6. Rate `length`, `say`, `spell`, `meaning` and `uniqueness` from 0 to 10. Omit `price`. Use the computed score only within its ruleset. Never let a total erase a serious weakness or change ratings after a domain check.

## Persist and check

1. Where writes are allowed, save survivors via `project_add_names` in groups of at most 100. Include `name`, `rulesetId`, supported `strategy`, stable `direction`, `technique`, `rationale` and `scoreParts`. Use ruleset ID `user` only for user-supplied names. Send a different `label` only for a user-approved spelling. Inspect `added` and `skipped`. Reuse returned labels, review existing evidence for duplicates and drop invalid entries. Save the specific strength and risk with `project_add_notes` of kind `editorial`. For creative-only work continue directly to comparison.
2. Apply [TLD coverage for a name](references/tlds.md#tld-coverage-for-a-name). Sample 2–3 strong names per promising direction as budget permits. For quick checks take the first two permitted suffixes and any required primary within budget. Exact .com allows only the bare label on .com. Other affix checks require explicit `allowAffixes` and a permitted ruleset variant.
3. For large or slow jobs [run or resume checks](references/discovery.md#check-and-resume) with `discovery_search` and monitor `discovery_overview`. Results persist automatically. For small, read-only or authorized affix checks, [group identical suffix sets](references/discovery.md#plan-exact-pairs) for `check_domains` within 100 labels, 30 suffixes and 200 pairs per call. Where allowed, save direct results including failures through `project_add_checks`, kind `domain`, against the originating labels.
4. Exclude unknown and registered domains from registration recommendations. Only explore [registered acquisition leads](references/discovery.md#additional-sources-when-explicitly-enabled) separately when `includeRegistered` is true. A timeout or missing result proves nothing. If checking fails entirely, explain the gap. Show unchecked ideas only by explicit request.
5. Quote finalists with `registrar_quote` in groups of up to 20 exact domains. Apply [offer decisions](references/evidence.md) for conflicting results, prices, timestamps and registrar notes. The final `report` refreshes quotes.

## Compare and present

Test finalists privately in a spoken introduction, navigation label and, when permitted, an email address. Check grammar, ambiguous boundaries and embarrassing readings. This is editorial simulation. Compare tradeoffs head to head. Prefer variety among equally strong options.

If candidates fall short, compare explicit preferences, editorial quality and resolved outcomes separately. For broad follow-ups try roughly 50% promising ideas, 30% unexplored associations and 20% contrasting approaches. With no clear winner favor exploration. Unknowns say nothing about demand. A few registrations cannot exhaust a whole direction. Never relax the brief to lift the hit rate.

Lead in chat with the strongest names, without unsolicited scoring tables. For checked recommendations give exact domain, association, reason to choose, main weakness, source, original time and uncertainty. Distinguish registry no-record, preliminary availability and live confirmation. Show first-year and renewal together with exact price labels if citing prices. Domain evidence cannot establish trademark clearance.

Respect explicit format and count. Explain shortfalls without padding. If nothing qualifies, state what failed and ask one useful calibration question when needed. Save only explicit shortlist decisions using the decision rules. Avoid unsolicited reports, emoji and urgency copy.
