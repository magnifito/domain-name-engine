# Offer decisions

When checks arrive out of order, use the newest observation for the same exact domain. Compare timestamps as instants, including timezone offsets. A newer unresolved result prevents treating an old lead as current. Resolve conflicting sources before claiming availability.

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

A provider's participation in `liveRegistrars` and an explicit `available` verdict establish a live availability response. A null verdict or an estimate alone cannot confirm availability. When `priceSource` is `table` or `none`, the row can retain the table's `checkedAt` even with a live availability response. Do not attribute that date to the availability check. If its independent timestamp is absent, mark the live verdict undated, hold it out of time-confirmed offers and preserve the table date only for its price. Keep original cache times during retries.

## Price limits

Evaluate the requested period and currency before comparing offers. Keep first-year and renewal from the same registrar together with the exact price label. Keep a missing amount unknown, including a missing premium flag. Zero is a value. Include material provider notes. Never combine one registrar's availability with another's price.

- A first-year cap applies to first-year cost. A separate renewal cap requires a known renewal in the requested currency.
- A hard cap excludes unverified, over-budget or incomparable amounts from the qualifying list. Give the reason separately when helpful.
- Do not silently convert currencies, treat a transfer fee as renewal, infer a premium renewal from a table or include a marketplace bid as an acquisition price.

When saving evidence, use `project_add_notes` with kind `registrar`, one entry per offer. Include the label, domain, registrar, top-level mode, availability, premium flag, price source, exact price label, original time and material limitations. Never save a quote as a registry check.
