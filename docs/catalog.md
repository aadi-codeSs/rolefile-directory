# Catalog and export formats

[Project overview](../README.md) · [Setup and privacy](setup.md) · [Verification](verification.md)

## Source and original exports

The [catalog snapshot](../snapshot/git.json) was recorded on 12 December 2026 at revision `723c54c514cdc5b5c9f407086c8692698be45f6a`. The prompts originate in [VoltAgent’s collection](https://github.com/VoltAgent/awesome-claude-code-subagents). The checked dataset has 166 unique slugs in ten ordered categories. It also defines eight indexed tools, ten use cases, 212 comparisons, 17 MCP servers and eight tutorials.

The [snapshot](../snapshot/) contains Markdown, Git blob hashes and metadata. The importer keeps the original order and memberships. One record, Agent Installer, uses Rolefile’s public data paths. Its original blob ID and catalog fingerprints are retained for comparison. The original generator and SEO helpers informed the field mapping, fallback parser, use-case scoring and comparison selection. Run `npm run import` to regenerate `generated/` and `public/data/`. The import verifies source blobs, slug uniqueness, order and memberships. Treat catalog text and configuration snippets as data.

| Original case | Count | Export rule |
| --- | ---: | --- |
| Standard | 157 | Remove front matter and trim the outer whitespace. |
| Malformed front matter | 8 | Retain the header in the exported text, matching the observed data. |
| Agent Installer | 1 | Use the [Rolefile edition](../snapshot/live/agent-installer.md). Ask for the actual site URL before using its JSON or Markdown files. |

The [independent reference](../tests/reference.mjs) reads pinned files directly. [Export tests](../tests/exports.py) also verify 330 unchanged public files against frozen hashes. Three files have separate expected hashes for the Rolefile edit — the full index and Agent Installer’s JSON and Markdown. The original baseline remains intact.

## Public paths

- `/data/rules.json` exposes the index. `/data/rules/{slug}.json` and `/data/rules/{slug}.md` expose individual agents.
- `/rules` and `/rules/{slug}` redirect to current URLs. Individual readers live at the root, for example `/typescript-pro/`.
- `/llms.txt`, `/robots.txt` and `/sitemap.xml` use the configured site origin.
- Try `/agents/#research-and-analysis`, `/agents/tools/read/`, `/agents/for/api-development/`, `/mcp/figma/`, `/learn/`, `/about/` and `/developers/`.
- At `/agents/compare/agent-installer-vs-agent-organizer/`, both roles request Read, Write and Glob. Only the installer requests Bash and WebFetch. Only the organizer requests Edit and Grep.

## Compatibility matrix

The converters in lib/convert.ts and lib/ports.ts are versioned together. npm run import reads the pinned source, generates the original contracts, then generates validated definitions and packages. Original and Adapted have independent payloads. Dots in native IDs become -dot- and the build checks case-insensitive collisions. Each adapted package includes setup, permissions, verification and removal instructions. Use **Setup & access** in the reader to inspect them.

| Target | Output relative to the project or bundle | Activation and access |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/sub-agents) | .claude/agents/name.md | YAML name, description and explicit supported tool list. Restart, check /agents and ask Claude to use the named agent. |
| [GPT editor](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts) | name/Instructions.txt, Setup.txt and optionally Reference.md | Use Create on the web with builder access. Paste Instructions and use Setup for metadata, starters and access checks. Upload the companion as knowledge where indicated. Test in Preview. |
| [Codex](https://developers.openai.com/codex/subagents) | .codex/agents/name.toml | Request delegation to the named role in a fresh project session. The minimal fields are name, description and multiline developer_instructions. Parent permissions and approvals remain in force. |
| [Gemini CLI](https://geminicli.com/docs/core/subagents/) | .gemini/agents/name.md | Local kind and explicit [tool IDs](https://geminicli.com/docs/reference/tools/). Check /agents and mention the agent by name. Check the installed version and its agent settings if unavailable. |
| [Cursor](https://cursor.com/docs/context/rules) | .cursor/rules/name.mdc | Mention @name in project chat. No globs or auto-selection description. alwaysApply is false. This is a manual project rule. |
| Other AI models | name.txt | Paste the full text into a context large enough to hold it, then provide the task and sanitized files. No project access assumed. |

Versions refer to the format and tool documentation reviewed on 12 December 2026. Installations can differ. Use a client that supports the listed project-level format. No minimum native build number was established. No native execution, installation, automatic authorization or one-click GPT import is offered. For each tool-enabled target verify the file in the client, check permissions and ask it to describe its role and required inputs without taking actions. Undo by removing the listed files and restarting the client or clearing the relevant project instructions. For GPTs, remove knowledge, authorized connections and the private GPT.

Claude and Gemini may inherit parent tools if the list is omitted. Exporters refuse empty native scopes and emit no wildcard. The eight built-in labels are Read, Write, Edit, Glob, Grep, Bash, WebSearch and WebFetch. All ten other labels map to explicit manual alternatives, including MCP gateways, catalog services, browser and coordination tools. See generated/packages.json and each package's capabilities array. Support means a format can represent a tool. Local permissions must still be checked. ChatGPT receives no assumed local shell. The 7,600-character instructions budget and 280-character summary budget are conservative Rolefile choices. The GPT editor guide does not promise a fixed numeric limit. Long agents include their full adapted source in Reference.md. Retrieval of knowledge by the destination model is not guaranteed.

Generated definitions retain the complete instructions, hashes, original metadata, inferred headings and source blocks. Unspecified personality is null and missing extracted lists are empty. Source tool declarations are treated as requested capabilities. No optional tools are invented. Extraction is heuristic and the full source stays available for inspection. Adaptation is deterministic. The installer becomes a guided manual workflow outside Claude. The adapted penetration-tester entry is limited to defensive report review and does not get terminal access. It is excluded from recommendations and personalization. Do not infer identical behavior across AI products.

## Attribution

Rolefile implements the file-tab mark, line illustration, navigation, split reader, comparison views, search, import pipeline, configuration exports, matching and checks. The upstream projects supply names, descriptions, examples, prompts, technical references, relationships, creator information and destinations.

- [Catalog MIT notice](../notices/directory.txt) and [VoltAgent MIT notice](../notices/VoltAgent.txt)
- [Adapted cmdk scoring](../notices/cmdk.txt)
- [IBM Plex Sans](../notices/sans.txt) and [IBM Plex Mono](../notices/mono.txt) under the SIL Open Font License
- [Icon sources](../snapshot/icons.json), [Devicon](../notices/devicon.txt), [Simple Icons](../notices/simple-icons.md) and [Lucide](https://lucide.dev/)

Third-party names and marks belong to their owners. The upstream notices cover their respective materials.
