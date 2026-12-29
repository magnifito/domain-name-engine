# Decisions on saved names

1. Confirm this is the intended project and the user allows writes. Match exact saved labels via `project_get` before recording. Never invent a saved candidate to make a vote possible. Keep unsaved benchmarks in context or the confirmed brief.
2. For explicit choices use `discovery_choose` once. `prefer` takes the winner as `label` and a distinct saved `against` label. The other name remains eligible. `reject` is an explicit negative and `pass` is neutral. `would_buy` requires the user's explicit intent and the exact domain for that saved label. It authorizes no transaction.
3. Supply the actual reason. If none was stated, quote the feedback in `reason` and omit `traits`. Keep traits limited to qualities the user actually named. For general comments or when discovery is unavailable, use `project_add_notes` with kind `feedback` on relevant saved labels. Do not duplicate decisions already in the project when resuming.
4. Use `project_shortlist` only for an explicit selection. Add to an existing list with `add`. Use `set` only for a complete replacement and `remove` for explicitly dropped labels. Preserve unrelated selections.
5. When a preference becomes an enduring change, use `brief` to confirm and merge it. The latest clear instructions take precedence over historical counts. An updated brief invalidates unfinished work under the previous version.
