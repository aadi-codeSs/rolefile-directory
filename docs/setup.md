# Running Rolefile

[Project overview](../README.md) · [Catalog and file formats](catalog.md) · [Verification](verification.md)

## First run

Use Node.js 22.13 or later and npm. Keep the repository's npm settings with the lockfile. In PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

```sh
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000/). For development, run `npm run import` before `npm run dev` on a new clone. The import creates `generated/` and `public/data/` from local files. No external service is required for standard exports. Video playback, creator images and some external logos need internet access.

Set `NEXT_PUBLIC_BASE_URL` to your own origin without a trailing slash **before building** to change share links, metadata and discovery files. For the alternative loopback server, build with `NEXT_PUBLIC_BASE_URL=http://127.0.0.1:4812` and run `npm run local`. Clipboard writes require a secure context such as HTTPS or localhost. When blocked, the reader offers selectable text.

## Choose how to match

| Configuration | What happens on submission |
| --- | --- |
| No keys | The server uses the local catalog. If the server cannot be reached, the browser can also calculate keyword matches. |
| Groq key | Groq interprets the task and ranks candidates retrieved locally. Personalization is available on supported agents. |
| Groq and Supabase | The server can retrieve candidates from the hosted index. If that index is stale or unreachable, Rolefile can still rank local candidates. |

Choosing a target such as ChatGPT or Codex does not require an OpenAI API key. Export formats and the ranking provider are independent.

### Enable Groq

1. Get a key from [GroqCloud](https://console.groq.com/keys). Check your project's [usage limits](https://console.groq.com/docs/rate-limits).
2. Create `.env.local` beside `package.json` from [the template](../.env.example), or edit your existing settings. Windows users can open **Open Rolefile settings.cmd** to create the file if missing. Supply `GROQ_API_KEY` there. Keep it out of source control, screenshots and client variables.
3. Restart the server. Submit the example in the [README](../README.md#try-it) and look for **AI-ranked**. If the provider is unavailable, the interface identifies local keyword results or reports the refusal.
4. To adapt a specific role, choose **Personalize for this task**. Preview the changes before applying. Repeat for other members as needed. The team ZIP defaults to standard versions. Explicitly select each personalized file you want to include.

The default `GROQ_MODEL` is `openai/gpt-oss-20b`, served by Groq. Another supported option in the project is `openai/gpt-oss-120b` when available to your Groq account. Matching usually makes two requests and personalization one. The live checks consume provider quota. See [Groq structured outputs](https://console.groq.com/docs/structured-outputs).

### Enable Supabase retrieval

Use a dedicated development project. The local snapshot remains authoritative. Supabase stores a rebuildable public catalog index. Rolefile calculates vectors locally using terms, adjacent word pairs, character fragments and skill tags. It uses the same [feature function](../server/features.ts) for queries and records.

1. Build the project. Enable the Data API for the public schema and apply [the migration](../supabase/migrations/202612120001_rolefile.sql) once in the SQL editor. If pgvector already exists, check that it uses the `extensions` schema.
2. In `.env.local` set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Use the publishable key. Keep `SUPABASE_SERVICE_ROLE_KEY` empty for the application.
3. Run `npm run setup:reader`. It creates or reuses a server token in `.env.local`. Import `work/rolefile-index.csv` into an **empty** `rolefile_catalog` table. The current snapshot has 166 rows. Apply `work/rolefile-reader.sql` to register the token fingerprint.
4. Run `npm run test:supabase` to check the stored vectors, four synthetic queries and access controls. Restart the server after changing settings.

The server supplies the publishable key and a private reader header. The [row-level policy](https://supabase.com/docs/guides/database/postgres/row-level-security) verifies the token fingerprint. The search function uses caller privileges. The reader can select identity and vector columns and has no write access. Keep [privileged keys](https://supabase.com/docs/guides/getting-started/api-keys) on the server.

**Index updates.** Supply `SUPABASE_SERVICE_ROLE_KEY` only to an isolated maintenance process and run `npm run index:agents`. The job upserts changes and removes obsolete records from this dedicated index. It makes no inference calls. Repeat it to check for 166 unchanged records. Rebuild an earlier neural index before using this version.

**Token rotation.** Remove the `ROLEFILE_READER_TOKEN` value, rerun reader setup, apply the new SQL and restart. Applying the SQL from a different checkout with another token changes which server can read this index.

**Rollback.** To return to local matching, clear the Groq key and all four Supabase and reader settings, then restart. To remove the optional index from a dedicated development project, review [the rollback SQL](../supabase/rollback.sql) first. It leaves the shared extension in place. To revoke only the reader, run the following in that project.

```sql
begin;
revoke execute on function public.rolefile_search(extensions.vector) from anon;
revoke select (slug,content_hash,embedding_model,dimensions,index_version,embedding) on public.rolefile_catalog from anon;
drop policy if exists rolefile_read_from_server on public.rolefile_catalog;
commit;
```

## What leaves the browser

Typing, changing platforms, and standard downloads make no inference calls. Use synthetic or sanitized tasks. Provider retention rules apply to anything sent for inference.

- `POST /api/rolefile/match` takes `task` and `platform`. With Groq enabled the server submits the task, then up to 12 candidate descriptions and capability summaries for ranking. It validates every returned slug against the shortlist. Hosted search receives the query vector.
- `POST /api/rolefile/personalize` also requires `slug`. The server accepts a constrained change to context, steps, deliverables and checks. It reapplies the converter to retain the role and permission boundaries. Standard downloads remain available if personalization fails.

The handlers require JSON, cap request bodies at 11,000 bytes and task text at 2,500 UTF-16 code units, and reject duplicate in-flight submissions. They use a 24-second deadline, four concurrent requests and a per-process limit of 24 model-backed submissions per minute. Completion token limits are 1,024 for analysis or personalization and 2,100 for ranking. There are no automatic retries. Multi-instance deployments need shared controls if they require a global limit.

## Reading and returning

Press `/` to focus search, `Ctrl+K` or `Cmd+K` for quick search, and `Esc` to close the current layer. In **Find my agent**, Enter adds a line and Ctrl+Enter or Cmd+Enter submits. On phones, Preview opens a dedicated reader. Back returns to your selection.

The theme follows the system until you choose one. Removing the `rolefile.theme` site preference and reloading restores the system default. A platform selection activates **Adapted** and is remembered locally. **Original** persists for the current tab. **Choose AI** clears the platform selection. Copy and download use the selected file. The Markdown link points to the original.

Editing the brief invalidates personalizations. **Reset to standard** discards one change. **Clear task** or a full reload clears the private draft and derived results. Copied text and files already on disk stay under your control.
