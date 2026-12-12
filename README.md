# Rolefile

Rolefile helps you pick a coding agent and turn its instructions into a file your AI tool can use.

Take **Postgres Pro**. In Claude Code, it lives in `.claude/agents/postgres-pro.md`. Codex expects a TOML file. Cursor uses a project rule that you can activate when you need it. Rolefile shows you the exact file, explains what access the agent needs, and lets you review it before you download.

You can search **166 agents**, compare their tools, and export for **six targets** without an account, an API key, or a database.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/desk-dark.png">
  <img src="docs/images/desk-light.png" alt="Rolefile showing the agent index, tool lists and a full Angular Architect prompt beside the selected result">
</picture>

## Run it locally

Use Node.js 22.13 or newer and npm. Run these commands from the project root.

```sh
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000/). The build regenerates the catalog and exports from the bundled snapshot. For development, run `npm run import` once after installing dependencies, then `npm run dev`.

## Try it

**If you know the agent**, search for [typescript pro](http://localhost:3000/?q=typescript+pro). Open **Preview** and choose **Copy prompt**. Now select **OpenAI Codex**. The reader switches to `typescript-pro.toml`. Choose **Original** to get the source prompt back.

**If you know the task**, open **Find my agent**, select a platform and try this brief.

> I'm building a React Native application with Supabase. I need to implement authentication, improve performance and review my database architecture.

Local matching suggests four roles. Each can own a different part of the review.

| Agent | What to ask for |
| --- | --- |
| Mobile Developer | Trace the sign-in flow from the React Native screen to the session state. |
| Auth Integration Engineer | Review token refresh, sign-out and expired sessions. |
| Postgres Pro | Check the schema, access policies and queries behind the app. |
| Performance Engineer | Measure slow interactions and check whether the changes helped. |

Keep one agent or choose **Select team → Review team**. The ZIP contains each configuration, a handoff guide, a manifest naming the final reviewer, and attribution. You decide which files to install and what permissions to grant.

[Mobile reader](docs/images/reader.png) · [Team ZIP preview](docs/images/team.png) · [Compare two agents locally](http://localhost:3000/agents/compare/agent-installer-vs-agent-organizer/)

## What gets exported

| Target | Output for Postgres Pro |
| --- | --- |
| Claude Code | `.claude/agents/postgres-pro.md` |
| OpenAI Codex | `.codex/agents/postgres-pro.toml` |
| Gemini CLI | `.gemini/agents/postgres-pro.md` |
| Cursor | `.cursor/rules/postgres-pro.mdc`, activated manually |
| ChatGPT | `Instructions.txt` and `Setup.txt` for the GPT editor, plus `Reference.md` for longer roles |
| Other AI models | `postgres-pro.txt` for pasting into a chat or project |

Open **Setup & access** to see what the target supports, where to place the file, and what to supply manually. A role that needs repository access may need you to share a sanitized diff. Rolefile never executes the exported instructions.

## How it works

- **Interface.** Next.js App Router, React, strict TypeScript and Tailwind CSS. The [search desk](lib/desk.tsx) uses a compact index and fetches full prompts on demand. It also searches tools and 17 MCP servers.
- **Conversion.** The [importer](scripts/import.mjs) checks the pinned source files. The [converters](lib/convert.ts) translate tool names and workflow instructions, then serialize 996 agent and platform combinations. Standard exports use no model calls.
- **Matching.** [Local ranking](lib/rank.ts) works out of the box. With Groq enabled, the [server](server/api.ts) analyzes the brief and ranks a shortlist of catalog entries. It rejects IDs outside that shortlist. An optional Supabase Postgres index uses pgvector to compare locally computed text features.
- **Personalization.** Groq can propose task-specific changes to a selected role. You review them before applying. The converter controls filenames, permissions and syntax.

To enable AI ranking and personalization, set `GROQ_API_KEY` in `.env.local` and restart the server. Groq can use the local catalog without Supabase. See the [setup and privacy guide](docs/setup.md) for configuration and fallback behavior.

**Keep secrets out of task briefs.** With Groq enabled, submitting a task sends it to Groq. Drafts stay out of share links and browser storage. Reloading clears them.

## Verify a build

```sh
npm run typecheck
npm run lint
npm run test:audit
```

The audit requires Chrome, Python 3.11+ and PyYAML. It writes to the system clipboard. The [verification guide](docs/verification.md) covers prerequisites, individual suites and recorded results. One check copies and downloads every original agent in a real browser and compares the contents with independently calculated hashes.

## Contributing

Found a broken setup step or want to suggest an agent? [Open an issue](https://github.com/aadi-codeSs/rolefile-directory/issues/new) with the agent name, target platform and a short example of what you expected. Remove private task text and credentials. For code changes, include a small test that reproduces the behavior.

[Rolefile on GitHub](https://github.com/aadi-codeSs/rolefile-directory) · Maintained by [@aadi-codeSs](https://github.com/aadi-codeSs)

## Catalog

The catalog includes prompts from [VoltAgent’s Awesome Claude Code Subagents](https://github.com/VoltAgent/awesome-claude-code-subagents). Rolefile adds the search interface, conversion engine, task matching, team downloads and verification tools. See the [catalog notes](docs/catalog.md) and [third-party notices](notices/).
