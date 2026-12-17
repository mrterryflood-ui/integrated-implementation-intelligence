# Organization service guide • pre-release sandbox

Open San_Antonio_Service_Guide.html locally in a browser. Use only the provided fictional addresses. Choose a language, ask for collection and water, select an address, give permission, and review the form and task trace. Toggle the water interruption and retry. Start over to clear the local preview. Links open real websites outside the sandbox.

## Rebuild and verify
Run from this directory with Node 24. No npm dependencies.
```
node build.mjs
node --test test.mjs
node server.mjs
```
The last command runs an optional loopback test API on port 8787 and prints a disposable sample bearer token for local development only. Stop it to destroy the token. Do not run on shared or public infrastructure. Browser tests require Python Playwright and Chromium. Set CHROME to the executable path and run python browser.py, optionally appending a local axe-core bundle path. Browser and API share the same engine. The offline file uses no API or remote model.

## Reproduce for another organization
Use gateway(accounts,profiles) with server-trusted identities, separate long random sandbox tokens, roles resident or admin, and unique organization ids. See the independent test fixture in test.mjs. Duplicate the city profile with new names, fictional sample choices, service-specific patterns and approved HTTPS sources. Rewrite service-specific copy and workflows in index.tpl and regenerate. No automatic tenant setup or ownership transfer. The starter handles two tasks and needs extension for different workflows. Distribute only the reviewed standalone service folder and generated HTML after rights approval. Never distribute the parent Panorama repository.

Resident endpoints under /san-antonio require Authorization Bearer plus the temporary token. POST /plan takes application/json with {"text":"moving","slot":0,"consent":true,"down":false}. GET /receipt reads the latest result, DELETE /receipt clears it. GET /sources checks deployment-approved feed configuration. GET /audit requires a separate admin token, returns only the organization’s recent route events. No write-through to providers. Test identities, in-memory counters and bounded event logs are temporary. Records expire on access after ten minutes or reset. Host restart loses state.

Optional server feed schema appears in test.mjs. A trusted operator must install a source-specific same-origin adapter and reviewed code dictionary. An unconfigured source remains unavailable. The demonstration uses curated references, not live API returns. Public guidance reviewed 16 December 2026 at https://www.sa.gov/Directory/Departments/SWMD/Garbage/My-Collection-Day and https://www.saws.org/service/start-stop-service/.

Before production, replace development identities with verified organization membership and user authorization, separate tenants in durable encrypted storage, implement retention and records controls, distributed quotas and monitored audit events. Obtain City and partner access, validate real feeds, multilingual and multimodal tasks, AI and security controls, accessibility, user tests, capacity and independent rebuild. No City endorsement, live transaction, production tenant, AI answer or verified benefit is implied. Roll back by removing the static guide and its entry point. No migration required.
