# Rolefile

Rolefile helps you pick a coding agent and inspect the instructions before using them in your project.

[Rolefile on GitHub](https://github.com/aadi-codeSs/rolefile-directory) · [Suggest an agent](https://github.com/aadi-codeSs/rolefile-directory/issues/new)

## Development

Use Node.js 22.13 or newer and run `npm ci`. The app uses Next.js, React, TypeScript and Tailwind CSS. Keep machine-specific settings outside version control.

## Catalog

The [snapshot](snapshot/) contains 166 roles. The [license notices](notices/) cover the catalog and prompts. Agent Installer uses the public data files of the Rolefile site you specify.

Run `npm run import` to generate the search index and Markdown files. The [importer](scripts/import.mjs) checks source hashes, order and group membership.

## Interface

The [catalog module](lib/catalog.ts) exposes short records for browsing. The [file-tab mark](lib/brand.tsx), local fonts and server icons are included in the project.

Press Ctrl+K or Cmd+K for quick search. Move with the arrow keys, press Enter to open a role or Escape to dismiss.

The [search desk](lib/desk.tsx) keeps the current result beside the prompt. Try searching for `typescript pro`. Preview, copy or download the full file from the result.

## Run locally

Run `npm run build` followed by `npm start`. Open [localhost:3000](http://localhost:3000/). Browse by tool or use case, compare two roles or open a server’s setup guide.

Set `NEXT_PUBLIC_BASE_URL` before building to change the origin in links and metadata. The sitemap, robots file and `/llms.txt` use that origin.

## Verification

After building, run `npm run test:routes` to check pages, agent order and exported data against the pinned inputs.

Use `npm test` in an isolated Chrome session for clipboard and download checks. It replaces the current clipboard contents.

The [manifest](public/manifest.json) lists the Rolefile icons. Inspect the browser tab and home screen icon when reviewing the production build.

When checking a phone layout, open a role from a filtered list. Use Back to confirm that the same result is selected and the scroll position is restored.

The [baseline](evidence/baseline/) holds independent checksums and comparison screenshots. Run `npm run test:endpoints` to check GET, HEAD, redirects and error paths.

## Platform exports

The [converters](lib/convert.ts) generate 996 packages for Claude Code, ChatGPT, Codex, Gemini CLI, Cursor and other models. Run `npm run test:exports` with Python 3.11+ and PyYAML to parse the files.

The [archive builder](lib/archive.ts) puts only the selected roles in a ZIP, along with a manifest, notices and a handoff guide. Downloading a file grants no permissions.

Use **Original** for the catalog prompt. **Adapted** shows the exact file for the selected platform. Inspect companion files and access requirements before copying.

## Match by task

The [local ranker](lib/rank.ts) gives extra weight to specific terms. A TypeScript generics question can use one role, while a database and mobile review can benefit from several.

An optional Supabase index uses pgvector for retrieval. Keep management credentials outside the web client and run indexing separately from the application build.

The [server](server/api.ts) validates model responses against actual candidates. Personalization can amend the task context, steps and checks. The converter controls the file path and permissions.

In **Find my agent**, describe the task and choose a platform. Keep the best match or select a team, review the members and download their configurations.

Use `npm run test:universal` for provider fixtures and browser coverage. The archive checks compare extracted configuration bytes with the expected files.

## Optional Groq setup

Set `GROQ_API_KEY` in `.env.local` and restart to enable AI ranking and personalization. Local text features let you use the catalog without an embedding API.

Test unavailable providers with `node --experimental-strip-types tests/provider.mjs`. Confirm that keyword results remain clearly labeled when AI ranking is unavailable.

For hosted retrieval, use a separate reader token. Run `npm run setup:reader` and review the generated database changes before applying them to your development project.

Try a React Native app with Supabase authentication, slow screens and a schema review. Look for coverage of mobile development, authentication, PostgreSQL and performance. Live inference consumes provider quota.

## Reading preferences

The interface follows the system theme until you choose light or dark in the header. Browser storage keeps a manual choice across visits.

Switch between platforms in the reader before copying. If clipboard access is blocked, select the visible text manually. Editing a task invalidates changes tied to the earlier brief.

Run `npm run test:themes` for theme selection, contrast and interaction checks. The responsive suites inspect the same views in each theme.

## Guides

See [configuration and privacy](docs/setup.md), [catalog formats](docs/catalog.md) and [verification](docs/verification.md) for setup, access requirements and testing.
