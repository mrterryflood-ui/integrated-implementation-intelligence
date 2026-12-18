# Paid models for public answers, December 18, 2026

**Before.** Every public question depended on free OpenRouter models. In the live test at 04:57 UTC all eight failed: five were refused by the no-data-collection rule, two were busy and one stalled.

**Changed.** On the owner's instruction, consented public questions now go first to `openai/gpt-6-luna`, then `google/gemini-3.1-flash-lite`, then `google/gemini-3.8-flash`, then the free models. At most three models read a question.

- **Grounding (RAG).** A paid request is built from retrieved passages (OpenAlex, Europe PMC, TinySearch/TinyFetch, Grants.gov, Federal Register). No admitted passage means no paid request. The unchanged evidence check withholds any answer whose quotations are not in those passages.
- **Spending.** The most a question could cost is reserved in the existing ledger before anything is sent, then replaced by the cost OpenRouter reports. An uncertain request keeps its full reservation. The shared limit is $2 per UTC day. At the limit, free models are still tried.
- **Price.** Each model has a ceiling in `lib/paid-public-routes.ts`, checked against the live catalog and sent to OpenRouter as `max_price`. A reported cost above it holds all public AI requests for review.
- **Privacy.** `data_collection: deny` is unchanged.

**Change or stop it.** Set `DIS_PUBLIC_PAID_DAILY_USD` (0 to 25). `0` turns paid models off. An invalid value also turns them off.

**Where to look.** Search logs for `PanoramaProvider`; `costMicroUsd` is millionths of a dollar. The daily total is the `PAID_SPEND_BUCKET` row of `dis_public_inquiry_budgets`, where `output_tokens` holds millionths of a dollar. Reusing that column avoids a production schema change.

**Limits.** The signed-in Council and organization document answers still use their configured free models: they have no dollar ledger, and private material needs its own decision. Set a matching credit limit on the OpenRouter key as a second, independent stop.
