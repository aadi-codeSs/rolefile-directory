# Verifying Rolefile

[Project overview](../README.md) · [Setup and privacy](setup.md) · [Catalog](catalog.md)

## Reproduce the checks

Run from the project root. Use Chrome, Node.js 22.13+ and Python 3.11+ with `python` on PATH. The recorded run used Windows, Node 25.2.1, npm 11.6.2, Python 3.13, Playwright 1.66.0 and axe-core 4.11.4.

The browser tests **replace the clipboard** and create temporary downloads. Use an isolated session, leave service credentials unset and keep other clipboard writers idle. The local tests start their own servers. They block external browser traffic and exercise fallbacks for remote media.

```sh
npm ci
python -m pip install PyYAML==6.0.3
npm run build
npm run typecheck
npm run lint
npm run test:audit
```

These suites write reports to `evidence/`. Preserve the [frozen baseline](../evidence/baseline/) and [historical link observations](../evidence/external.json). A rerun replaces the other reports.

| To check | Run after the build |
| --- | --- |
| Ordered groups, canonical URLs, original prompts, clipboard and navigation | `npm test` |
| GET, HEAD, assets, missing routes and redirects | `npm run test:endpoints` |
| Focus recovery, menus, doubled text and accessibility | `npm run test:regression` |
| Search and preview every agent, plus category jumps, MCP and tutorials | `npm run test:catalog` |
| Every page at 320, 375, 390, 768 and 1440 CSS pixels | `npm run test:render` and `npm run test:dark` |
| Offline providers, validation, exports, personalization and team ZIP | `npm run test:universal` |
| Theme switching, storage, contrast, clipboard and error states | `npm run test:themes` |
| Dark mode exports and all six mobile team ZIPs | `npm run test:exports-dark` and `npm run test:bundles` |

For individual runs, run `npm run test:routes` first to create the route inventory. The command `npm test` includes it, then runs `test:browser` and `test:report`. Set `BROWSER_CHANNEL=msedge` for the original browser suite if you use an installed Edge. Other suites use Chrome by default. The full audit expects Chrome.

## Recorded checks

The [December 2026 review](checks.json) predates the Rolefile repository links and the Agent Installer change. For the current export checks, see the [catalog notes](catalog.md). It used a series of separate suite runs. Counts measure different things and overlap.

| Check | Result |
| --- | ---: |
| Catalog pages | 432 |
| GET and HEAD requests | 5,968 |
| Original agents copied and downloaded | 166 |
| Original data files checked against frozen hashes | 333 |
| Standard packages parsed across two matching builds | 996 |
| Rendered layouts across five widths and two themes | 4,320 |
| Automated accessibility scans | 87 with no reported violations |

The export suite checks ZIP paths, contents, YAML, TOML and source hashes. Automated scans cannot certify accessibility. Chrome viewport emulation leaves real devices, native screen readers and other browser engines to test. The exports were checked as files. They were not executed in each target client. The external-link observations predate this documentation pass.

## Live integrations

These commands use your configured services. Review [setup](setup.md) first. `npm run test:supabase` checks 166 vectors and access controls. `npm run check:services` checks connectivity. Adding `-- --live` sends synthetic requests to Groq and consumes quota. The offline provider fixtures never substitute for this check.

To repeat the browser test, build with `NEXT_PUBLIC_BASE_URL=http://127.0.0.1:4812` and run `npm run local`. In a second terminal run `node tests/groq-live.mjs` followed by `python tests/groq-team.py`. The test reviews a synthetic React Native project, checks the team archive and compares a personalized download with the reviewed text. Model recommendations can vary.

## Additional reports

- Run `node tests/measure.mjs evidence/after` and `node tests/review.mjs` after the full audit to compare layouts and local measurements. Run `node tests/dashboard.mjs` to build an endpoint report.
- To exercise the optional read-only aliases, use a second checkout. Set `ROLEFILE_SOURCE_EXTRAS=true` and `NEXT_PUBLIC_BASE_URL=https://rolefile.example` in that shell. Use the example origin only for the test. Run `npm ci`, `npm run build`, `npm run test:endpoints` and `node tests/role-api.mjs` there. These produce `evidence/extras.json` and `evidence/role-api-on.json`. Copy both back into the default checkout's evidence directory to include the optional results in a dashboard.
- From the first checkout run `node tests/repro.mjs . ../other-rolefile-copy`, substituting the real path to your second built checkout. It compares the manifest, definitions and every package hash between the two builds.
