---
name: generate
description: Use when a saved naming project needs new names, more like a favorite, preference comparisons or creative-only drafts. For a new brief use brief, for an end-to-end search use find-domain. Skip standalone domain lookups and finalist reports.
---

# Generate

The agent creates and judges names; the server stores them and checks domains. A computed score is an agent rating, not independent evidence of brand quality. The goal is a brand worth choosing, not a quota of unregistered domains.

## Select the task

- New names for an existing brief, including “more like this” → continue here. Resolve an ambiguous project before writes or network calls.
- New project or a lasting constraint change → use `brief` first. Use `find-domain` to coordinate a full search.
- Existing shortlist only → route to `research`, `language-check` or `report` for the requested evidence. A direct price or availability question needs only the matching lookup. Never start a new round just because a domain was mentioned.

If the user requests no saving, omit every project mutation, including feedback, shortlist changes and background jobs. Read saved context as needed. Use direct lookups only when checks are requested or expected and external access is allowed. Disclose that direct lookups can populate the engine cache.

## Load and calibrate

1. Resolve the saved slug from context or `project_list`. Call `discovery_overview` for the latest brief, preferences, prior outcomes and interrupted work, then `ruleset_get` for the selected rulesets. Use `project_get` for full history or pass `focus` with up to 50 saved labels for targeted notes and checks. Surface recovery warnings. If discovery tools are unavailable, use `project_get` and the small manual path below and disclose any limits.
2. Read the current brief, existing labels, notes, and shortlist. In particular retain `positioning.emotionalPromise`, `nameRules.creativeGuidance`, `nameRules.references`, and `nameRules.domainPolicy`. Apply newer user feedback. Do not repeat rejected names or the pattern the user rejected under new spellings. Benchmarks illustrate qualities, not names to imitate.
3. Save explicit user feedback with `project_add_notes` as `feedback`. For decisions on saved labels use `discovery_choose` with the user's reason, only explicitly stated traits and a decision. `prefer` compares `label` against `against`, `reject` concerns the named option, `pass` is neutral and `would_buy` requires the exact domain the user actually wants to buy. A preference or shortlist never implies purchase intent or a purchase. Use `brief` for confirmed enduring changes, merging existing preferences. Use only this project's taste history unless the user specifically asks to transfer preferences from another project.
4. Synthesize a short creative brief: audience, product truth, emotional benefit, personality, and exclusions. Distinguish shipped features from ambitions. Do not translate an emotion mechanically into mandatory name words.

Use feedback to separate what to preserve from what is still open. “I like the direction, give me more” calls for another pass. Preserve the appeal, change the route to it. For "more like X", explore the specific quality the user likes. Ask one short contrast question only when a rejection leaves you unable to choose a useful direction. Offer two distinct associations and "neither". Save stated reasons, keeping guesses provisional.

## Pick a budget

Default to quick. Use deep for explicitly broad work and exhaustive for maximum coverage. Apply the smaller of the selected mode and any user ceiling separately to directions, drafts and unique domains. Count across all agents and waves. An explicit finalist count overrides the suggested list size only. Explain a shortfall instead of padding the results.

| Mode | Directions | Raw drafts | Unique domains | Recommended |
| --- | ---: | ---: | ---: | ---: |
| Quick | 6 | 100 | 30 | up to 5 |
| Deep | 20 | 1,000 | 300 | up to 10 |
| Exhaustive | 40 | 5,000 | 1,500 | up to 25 |

For multi-wave searches use the [private worksheet](templates/review.md) to track actual scope, evidence and remaining budget. Read [creative techniques](references/techniques.md) for a fresh round. For large searches, background checks, listing research or recovery, use [search operations](references/discovery.md). Respect the user's requested count within the available quality and check budget.

## Explore different ideas

Before drafting, scan recent rounds for repeated words, sounds, images and promises. Set the most overused ones aside for a fresh pass unless the user requested them. Keep this temporary constraint out of the saved brief. If every draft could already have appeared in the last round, change the source of the ideas.

Start from moments specific to this product. Trace one piece of work from the first human action to the visible result. Where does responsibility change hands? What would someone say, see or stop doing? What can go wrong here that the product prevents? Treat imagined dialogue as a creative exercise.

Draft in two passes within the same budget. First capture the intuitive answers. Then put them away. For the second pass, temporarily exclude their main metaphors and the brief's obvious keywords. Find a less obvious detail of the work, such as a tool, a mark on a document, an industry expression or a tiny ritual. Seek a name that means one thing to a practitioner and something broader to a buyer. Keep the product's scope intact.

For example, a bakery's ordering tool can start with freshness and convenience. A baker also counts reservations before dawn to know what goes into the oven. “First Batch” can mean both the morning bake and a customer's place at the front of the queue. Borrow the reasoning, never the vocabulary. If this specific detail could be removed from the brief without changing any second-pass ideas, look again.

For quick searches try 4–6 territories if useful. For deeper work add distinct directions in waves. Separate the brand strategist, copywriter, linguist, lateral thinker and domain specialist perspectives. When independent agents are available and permitted for broad work, give each the same brief, constraints, recent exclusions and a separate technique with its own share of the budget. Keep drafts private until pooling. One coordinator handles project writes and external checks. Otherwise work in separate passes. Evaluate shuffled names as a skeptical buyer without authors, scores, rationales or domain status, then inspect the reasoning.

- Borrow from another field facing the same problem. What object, gesture or rule makes it work there? Translate the mechanism back to this customer. Drop the analogy if it needs a history lesson.
- Listen for a phrase someone would actually say at the turning point. Try it whole, then compress it without losing its rhythm. When domain wordplay is welcome, let an allowed extension finish the thought and read it aloud.
- Find a familiar expression that works twice, once literally in this product and once as an emotional payoff. For a tool for rescuing unfinished writing, “pick up the thread” suggests both continuity and the physical act of mending. Follow the image beyond the obvious synonym.
- Work from sound if the brief invites it. Try a striking rhythm, shared syllable or unexpected word boundary. Check whether a listener could repeat and spell it after one hearing.

Separate what a name suggests from how it is built. Even a compound-only brief can support an everyday idiom, an unexpected concrete pairing and a phrase of action. Keep room for a surprising idea beside the most obvious fit. Use only approaches compatible with the brief.

Rulesets supply constraints and score weights. Their style weights are starting preferences, not mechanical allocations that override the brief. If the selected rulesets cannot accommodate the requested breadth, adjust them through `brief`; never mislabel a candidate's style to force it through. Seed from situations, benefits, images, relationships, and language outside the product's literal feature list. Do not generate a Cartesian product of generic prefixes and suffixes.

Start with 30–60 private drafts or fewer for a narrow brief. For larger sets, use `discovery_expand` to interleave curated variations and remove existing labels before judging. Compare both passes. Hide the names and compare their explanations. If the explanations are interchangeable, keep the strongest expression and spend the freed effort on a different observation. Also cluster shared roots, sounds and near-identical constructions. If removing one repeated word collapses a whole territory, rebuild it from another source.

## Judge before domain checks

For each candidate ask: **Would I still recommend considering this name if its domain status were unknown?** Reject it if the answer depends on availability or a strained explanation.

- Enforce label validity (lowercase ASCII letters, digits, inner hyphens; 1-63 characters), ruleset length and filters, and project overrides. Ban words from `filters.bannedWords`, `overrides.ban`, and `personality.avoid`, including compounds. Respect `filters.bannedPairs`, `filters.hyphens`, and `filters.numbers`.
- Reject unnatural word pairings, interchangeable corporate filler, obvious brand imitations, unwanted cuteness, and unmotivated invented words. Apply the user's reasons, not a universal ban on particular styles.
- Check naturalness, sound, spelling from hearing, memorability, distinctiveness in the category, credibility, and fit with the emotional promise. Check likely pronunciation issues in the target languages early; the later `language-check` is deeper.
- Give each survivor a specific association, a credible reason someone would want the brand, and its main weakness. If many names have interchangeable rationales, revisit the territory.
- A serious weakness cannot be averaged away by short length or a high total. A familiar dictionary word is not automatically less distinctive than a coinage; judge the association in its category.

Rate survivors 0-10 for `length`, `say`, `spell`, `meaning`, and `uniqueness`; leave out `price`. `project_add_names` computes the weighted score. Use it as a secondary aid within a ruleset, not a cross-ruleset leaderboard. Never raise ratings after discovering an unregistered domain.

## Save and check

For explicit creative-only work, save survivors and editorial notes unless the user requested no writes. Skip steps 3–6, external research and all claims about availability. Return bare names when explicitly requested. Otherwise mark the batch unchecked once. A request for available names in a compact format still requires evidence.

1. Save editorial survivors with `project_add_names` (at most 100 per call): `name`, `rulesetId`, `strategy` (a supported style), `direction` (stable customer association), `technique` (construction), `rationale`, and `scoreParts`. The rationale records territory and association. For user-supplied names use `rulesetId: "user"`. Send `label` only when it differs from the display name without spaces and the user accepts that spelling.
2. Use `project_add_notes`, kind `editorial`, to save the main weakness and why the name passed. This keeps judgment available when resuming, even when a domain fails.
   Include the territory and construction so later rounds can see which approaches were actually tried. Keep rejection reasons attached to the idea, not just its exact spelling. These notes are internal; do not turn them into an unsolicited report.
3. Start with a small availability sample of editorial survivors across several territories, usually 2-3 per promising territory. These are part of the normal batch, not additional checks: reuse their results. Then check further strong survivors, within the remaining domain budget. This discovers crowded directions before spending the whole search there. Build coverage using **TLD coverage for a name** in [references/tlds.md](references/tlds.md). For the quick pass, use the first two allowed TLDs, plus `com` only when permitted and required. Exact `.com` means only `<label>.com`; no alternative extensions or affix rescues. Affixes are checked only when `domainPolicy.allowAffixes` is explicitly true, using the ruleset's permitted variants.
4. For deep, exhaustive or slow checks use `discovery_search` and `discovery_overview` as described in [search operations](references/discovery.md). Those results persist automatically. Group direct calls by identical allowed suffix sets to avoid unintended pairs. For small manual or permitted affix batches, call `check_domains` with at most 100 names, 30 TLDs, and 200 domains per call. Save the exact results through `project_add_checks`, kind `domain`, including failed candidates for deduplication and traceability.
5. Keep registered domains out of the recommendations unless `domainPolicy.includeRegistered` is explicitly true. An `unknown` result does not pass the availability filter. If live checking fails altogether, say so; only show unchecked ideas when the user asks for them.
6. For the strongest eligible finalists, call `registrar_quote` (at most 20 domains) before recommending them. `availability: unavailable` from a live registrar excludes that offer; conflicting registrar results need resolution before a confident recommendation. An unknown or table-only result never confirms purchase availability. Record exact quote evidence as `project_add_notes`, kind `registrar`, with domain, registrar, mode, availability, premium flag, source/price label, and `checkedAt`. The final `report` refreshes quotes.

## Expand, compare, stop

When candidates fall short, use `discovery_overview` to compare directions by explicit preferences, editorial quality and resolved outcomes separately. For a broad follow-up, aim for roughly half the effort on promising ideas, 30% on unexplored associations and 20% on deliberately different approaches within the brief. If there are no clear winners, favor exploration. Declining variety or interchangeable explanations call for a new creative source. Stop when enough strong options survive, no productive route remains or the budget runs out.

Let the early sample guide effort, not taste: repeated registered results justify trying less obvious vocabulary or another construction, while unknown/error responses reveal nothing about a territory's availability. A small sample cannot prove a whole direction is exhausted. Keep some exploration in underrepresented directions rather than spend every remaining check where the first free domain appeared. Do not increase a name's score or relax spelling, meaning, or exact-domain requirements to improve the pass rate.

Compare finalists head to head: which has the stronger natural association, which sounds and spells better, and what tradeoff distinguishes them? Prefer variety when quality is comparable, but do not keep a weak name to fill a territory. If all finalists are near-identical, revisit the exploration before presenting them.

Stress-test each finalist in ordinary use: a spoken introduction, a product-navigation label, and an email address using its exact domain. Look for awkward grammar, ambiguous word boundaries, embarrassing readings, or a need to spell it out every time. This is an editorial simulation, not a claim that customers tested or preferred the name. Do not replace semantic judgment with character counts or consonant/vowel scores; mechanically pronounceable nonsense is still nonsense.

Use the selected mode's shortlist size as a guide. Honor a requested count within the search budget and explain any shortfall. If none is compelling, say so and ask one high-value calibration question grounded in what failed. Do not dump registered names or label weak survivors "strong candidates". A broader round requires a changed direction or a user request, not another automatic batch of the same construction.

## Present directly in chat

Follow an explicit response format first. For creative-only, names-only requests, return just the names, with no claims or closing question. Otherwise lead with the names, not a file link, the full candidate inventory, or a score table. For each include:

- Name and exact domain.
- Creative territory and natural association.
- Why someone would want this as their brand.
- Main weakness or ambiguity.
- Domain evidence: source, original check date/time, and remaining uncertainty.

Distinguish "no registry registration record found" (the RDAP/WHOIS signal), "likely available" (the preliminary `check_domains` verdict), and "registrar-confirmed purchase availability" (only a live registrar's `available` result). DNS absence alone proves none of these. Do not replace a cached result's timestamp with today's date. Premium/reserved names can evade registry checks. Domain evidence is separate from trademark and existing-brand research.

If mentioning a price, use `registrar_quote`'s exact price label and show first-year and renewal together; unknown stays unknown. Otherwise leave detailed price comparisons for `report`.

Ask which names or directions resonate; save the user's choice with `project_shortlist`, mode `set` or `add`. Explain the strongest tradeoffs without pretending there is an objectively best brand. No report file, HTML page, or visual review surface unless the user requests one. No emoji or urgency copy.
