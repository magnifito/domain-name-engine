# Offer decisions

Start with the exact label and suffix permitted by the current brief. Match by `quotes[].domain` and registrar, never by response position. Check each row separately, including in top-level `mode: "live"` responses. A live response may contain fallback table prices from another registrar.

| Evidence | Decision |
| --- | --- |
| Registered | Exclude from standard registration. Only consider as an acquisition lead when explicitly enabled. |
| Unknown, failed, missing or DNS absence alone | Unresolved. Do not rank as available. |
| RDAP or WHOIS no record alone | State only that signal. A nameserver conflict needs resolution. |
| `likely_available` without a confirming registrar | Preliminary only. State the registry source, confidence, original time and reservation or premium uncertainty. |
| Live registrar says unavailable | Remove that offer. Never use another registrar's table price to revive it. |
| Live registrar says available | Cite the exact registrar and original time for that offer. If live answers conflict, hold it out of confirmed recommendations pending a fresh resolution. |
| No registrar quote returned | Report the gap. A previously checked preliminary lead can remain preliminary only if the user accepts that level of evidence. |

A provider's participation in `liveRegistrars` and an explicit `available` verdict establish a live availability response. The price source describes the price. A null verdict, missing timestamp or an estimate alone cannot establish a current confirmed offer. Preserve cache timestamps, including during retries.

When saving evidence, use `project_add_notes` with kind `registrar`, one entry per offer. Include the label, domain, registrar, top-level mode, availability, premium flag, price source, exact price label, original time and material limitations. Never save a quote as a registry check.
