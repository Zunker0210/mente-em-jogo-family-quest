<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Data access goes through the browser Cloud client with RLS as the security boundary; server functions (`src/lib/*.functions.ts`) only for privileged actions (account deletion, admin premium grant). Why: family isolation and plan gating must hold even if UI is bypassed.
- Plan gating lives in the database (`has_premium`, `can_access_week`, `max_children_for`, children-limit trigger); `src/lib/rules.ts` only mirrors it for UI and is covered by tests. Why: never trust the client for Premium.
- Activity publishing is validated by a DB trigger (description, objective, materials, steps required). Why: incomplete content must never appear as available.
- Internal permission functions (`has_role`, `has_premium`, `is_child_owner`, `max_children_for`, `can_access_week`, `level_summary`) are executable only by `authenticated`/`service_role`; policies calling them must be `to authenticated` and wrap `auth.uid()`/role/terms checks in `(select ...)`. Why: no anonymous probing, one evaluation per query.
- Cover/video/gallery completeness is advisory (`activityChecklist`/`publishWarning` in `src/lib/rules.ts`); `validate_activity_publish` never checks media. Why: admins may publish text-only activities on purpose.
- Roles live in `user_roles`; signup only ever grants `responsavel`, admin is granted by an existing admin, and a trigger blocks removing the last admin. If no admin exists, the project owner recovers by running a migration that inserts the admin row for a known user id. Why: prevent privilege escalation.
- Content access requires level, week and activity all published plus plan permission (`can_access_week`, `level_summary`). Why: drafts/archived must not leak by direct URL.
- Admin activity saves go through the transactional `admin_save_activity` RPC (role checked in DB, optimistic concurrency via `updated_at`); never write activities/skills separately from the client. Why: no partial saves.
- Activity text stores the child as `{{nomeCrianca}}`; render through `personalizeActivity` (`src/lib/personalize.ts`), never mutate family records. Why: content serves any family.
- Selected child profile is kept in localStorage via `ChildProvider` (`src/lib/children.tsx`). Why: quick switching without extra tables.
- Legal docs live in `site_settings` (`title`, `body` as Markdown, `version`); render only via `SafeMarkdown` (`src/components/markdown.tsx`, no raw HTML, safe URLs). Why: admins edit text without any script injection risk.
- Terms acceptance is recorded only through `accept_current_terms(p_version, p_privacy_version)` (rejects versions other than the current ones; metadata and verification errors never count as accepted; server sets versions and time; table is read-only for users and a new version adds a row, never edits one). `has_accepted_current_terms()` requires the current Terms and Privacy versions and is part of the non-admin read policies of activities, activity media/skills and the media bucket; `TermsGate` only mirrors it in the UI. Why: acceptance must hold via direct API and records must not be forged, edited or deleted.
- Activity images live in the private `activity-media` bucket; reads use short-lived signed URLs; uploads go only through the admin server function `uploadActivityImage` (role checked in DB, real content validated by `src/lib/image-validate.ts`, canonical MIME); browsers have no storage insert/update policy; one cover per activity (unique index, `admin_set_media_cover`); order via `admin_reorder_media`; videos store only validated provider+id (DB check) and embed URLs are built in `src/lib/video.ts`, loaded on click and storage RLS mirrors activity visibility; `step_index` links an image to a step (out-of-range = general). Why: Premium/draft media must not leak by URL.
- Batch image import (`/admin/importar-imagens`) runs through `importActivity` in `src/lib/image-import.ts` (pure, deps injected, tested): cover first, gallery re-checked only after; covers are uploaded with `asCover` so `uploadActivityImage` sets the cover server-side and rolls the image back if that fails; an auth failure stops the whole batch; existing covers/galleries are skipped, never replaced. Why: idempotent re-runs and no orphan cover counted as gallery.

- Admin Premium calculations live in `src/lib/admin-premium.ts`, shared by server and UI, with boundary tests; grants use conditional updates on `updated_at` and bounded retry to avoid shortening concurrent renewals. Why: one date rule and no silent overwrites.
- Unlimited-to-dated Premium requires server-returned confirmation bound to the current subscription version; only admin-checked server functions resolve account emails. Why: no silent loss of unlimited access or private account exposure.
- Keep Vite exactly pinned and launch-editor pinned via an override; preserve Bun's minimumReleaseAge without adding exceptions during security updates. Why: targeted security updates must not cause unrelated dependency upgrades.
