# Anonymous progress totals and the paid-answer key (December 18, 2026)

**Before.** Panorama holds two OpenRouter keys. It always used `WRAPAROUND_OPENROUTER_API_KEY`, whose provider-side limit is $0, so paid answers were refused with `KEY_LIMIT`. Nothing recorded whether people got help.

**Changed.**
- Paid public answers use `OPENROUTER_API_KEY`, by owner direction. Free models keep the dedicated key. The key is chosen by kind of model; a refusal never moves a request to the other key. The shared daily dollar limit is unchanged. Startup logs the main key's status and dollar limit.
- People can choose to add what they needed, whether they got help, and what got in the way. Search has a one-press rating. `/city` shows Austin totals.

**Why.** To learn where help breaks down without collecting anything about a person.

**How it stays anonymous.** One number per day, per place (Austin or elsewhere), per listed answer. No person, session, address or typed text. Timestamps are truncated to the day so answers sent together cannot be matched. Totals under 10 are withheld and the rest rounded down to a multiple of five. It reuses the existing ledger table, so there is no schema change.

**Limits.** Totals count answers, not verified people, and are not representative. Answers cannot be withdrawn. The runtime role cannot delete rows, so daily totals do not expire by themselves; only the last 90 days are read. The per-minute limit is per server process.
