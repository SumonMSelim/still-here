-- A saved review: one comparison of a staff list with account lists.
-- reviews: the dated record. findings: what was found. decisions: what the user chose.
-- Findings and decisions are history, so they take no update or delete.

create table public.reviews (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid(),
  label      text not null,
  created_at timestamptz not null default now()
);

create index reviews_owner_idx on public.reviews (owner_id);

alter table public.reviews enable row level security;

create policy "reviews_select_own" on public.reviews for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "reviews_insert_own" on public.reviews for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "reviews_delete_own" on public.reviews for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, delete on public.reviews to authenticated;

create table public.findings (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid(),
  review_id  bigint not null references public.reviews (id) on delete cascade,
  source     text not null,
  account    text not null,
  person     text,
  live       boolean not null,
  access     text not null,
  basis      text not null,
  state      text not null,
  last_used  date,
  created_at timestamptz not null default now()
);

create index findings_owner_idx on public.findings (owner_id);
create index findings_review_idx on public.findings (review_id);

alter table public.findings enable row level security;

create policy "findings_select_own" on public.findings for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "findings_insert_own" on public.findings for insert
  to authenticated with check ((select auth.uid()) = owner_id);

grant select, insert on public.findings to authenticated;

create table public.decisions (
  id         bigint generated always as identity primary key,
  owner_id   text not null default auth.uid(),
  finding_id bigint not null references public.findings (id) on delete cascade,
  action     text not null,
  note       text,
  created_at timestamptz not null default now()
);

create index decisions_owner_idx on public.decisions (owner_id);
create index decisions_finding_idx on public.decisions (finding_id);

alter table public.decisions enable row level security;

create policy "decisions_select_own" on public.decisions for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "decisions_insert_own" on public.decisions for insert
  to authenticated with check ((select auth.uid()) = owner_id);

grant select, insert on public.decisions to authenticated;
