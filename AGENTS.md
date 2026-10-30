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
- Roles live in `user_roles` (first signup becomes admin); never on profiles. Why: prevent privilege escalation.
- Selected child profile is kept in localStorage via `ChildProvider` (`src/lib/children.tsx`). Why: quick switching without extra tables.
