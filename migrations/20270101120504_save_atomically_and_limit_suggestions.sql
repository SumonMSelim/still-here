-- Saves a review in one transaction, closes cross-owner inserts, and lets the database enforce the AI budget.

-- A foreign key check ignores row level security, so each child insert must prove its parent is the user's own.
drop policy "findings_insert_own" on public.findings;
create policy "findings_insert_own" on public.findings for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.reviews r where r.id = review_id and r.owner_id = (select auth.uid()))
  );

drop policy "decisions_insert_own" on public.decisions;
create policy "decisions_insert_own" on public.decisions for insert to authenticated
  with check (
    (select auth.uid()) = owner_id
    and exists (select 1 from public.findings f where f.id = finding_id and f.owner_id = (select auth.uid()))
  );

alter table public.reviews add constraint reviews_label_length check (char_length(label) between 1 and 100);
alter table public.findings
  add constraint findings_text_length check (char_length(account) <= 500 and char_length(person) <= 500),
  add constraint findings_source check (source in ('cloud', 'code', 'email', 'chat')),
  add constraint findings_access check (access in ('admin', 'member', 'unknown')),
  add constraint findings_basis check (basis in ('email', 'confirmed', 'name', 'none')),
  add constraint findings_state check (state in ('left', 'current', 'unsure', 'unknown', 'not-a-person'));
alter table public.decisions
  add constraint decisions_note_length check (char_length(note) <= 600),
  add constraint decisions_action check (action in ('confirmed', 'removed', 'kept', 'not-a-person'));

-- Runs as the caller, so the policies above still apply.
create function public.save_review(p_label text, p_findings jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare
  v_review bigint;
  v_finding bigint;
  f jsonb;
begin
  insert into public.reviews (label) values (p_label) returning id into v_review;
  for f in select value from jsonb_array_elements(p_findings) loop
    insert into public.findings (review_id, source, account, person, live, access, basis, state, last_used)
    values (v_review, f->>'source', f->>'account', f->>'person', (f->>'live')::boolean, f->>'access', f->>'basis',
            f->>'state', (f->>'last_used')::date)
    returning id into v_finding;
    if jsonb_typeof(f->'decision') = 'object' then
      insert into public.decisions (finding_id, action, note)
      values (v_finding, f->'decision'->>'action', f->'decision'->>'note');
    end if;
  end loop;
  return v_review;
end $$;
revoke execute on function public.save_review(text, jsonb) from public, anon;
grant execute on function public.save_review(text, jsonb) to authenticated;

-- One row per AI request. The insert is the permission: the server asks the model only if this row was accepted.
create table public.suggestion_requests (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index suggestion_requests_created_idx on public.suggestion_requests (created_at);
alter table public.suggestion_requests enable row level security;

-- Counts other users' rows too, which the caller may not see, so it runs as its owner in a schema the API does not serve.
create schema private;
create function private.may_ask_ai() returns boolean
language sql stable security definer set search_path = '' as $$
  -- shortcut: requests in the same instant can pass the limit together, lock a counter row if the cost ever matters
  select count(*) filter (where owner_id = (select auth.uid())) < 10 and count(*) < 100
  from public.suggestion_requests where created_at > now() - interval '1 day'
$$;
revoke execute on function private.may_ask_ai() from public;
grant usage on schema private to authenticated;
grant execute on function private.may_ask_ai() to authenticated;

create policy "suggestion_requests_insert_own" on public.suggestion_requests for insert to authenticated
  with check ((select auth.uid()) = owner_id and (select private.may_ask_ai()));
-- The caller may set only the owner, which the policy checks, so a request can't be backdated.
grant insert (owner_id) on public.suggestion_requests to authenticated;
