create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  reading_language text not null default 'en',
  banned boolean not null default false,
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table proposals (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  status text not null default 'open' check (status in ('open', 'claimed', 'closed')),
  created_at timestamptz not null default now()
);

create index proposals_open_created on proposals (created_at) where status = 'open';

create table threads (
  id uuid primary key default gen_random_uuid(),
  proposal_id uuid not null unique references proposals (id) on delete cascade,
  author_id uuid not null references profiles (id) on delete cascade,
  responder_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  closed boolean not null default false,
  publish_author boolean not null default false,
  publish_responder boolean not null default false
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads (id) on delete cascade,
  author_id uuid not null references profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index messages_thread_created on messages (thread_id, created_at);

create table translations (
  message_id uuid not null references messages (id) on delete cascade,
  language text not null,
  body text not null,
  primary key (message_id, language)
);

create table blocks (
  blocker_id uuid not null references profiles (id) on delete cascade,
  blocked_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles (id) on delete cascade,
  thread_id uuid not null references threads (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;
alter table proposals enable row level security;
alter table threads enable row level security;
alter table messages enable row level security;
alter table translations enable row level security;
alter table blocks enable row level security;
alter table reports enable row level security;

create or replace function shares_thread(left_id uuid, right_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from threads
    where (author_id = left_id and responder_id = right_id)
       or (author_id = right_id and responder_id = left_id)
  );
$$;

create policy profiles_select on profiles
  for select to authenticated
  using (id = auth.uid() or shares_thread(id, auth.uid()));

create policy profiles_update on profiles
  for update to authenticated
  using (id = auth.uid() and banned = false)
  with check (id = auth.uid() and banned = false);

create policy proposals_select on proposals
  for select to authenticated
  using (
    author_id = auth.uid()
    or status = 'open'
    or exists (select 1 from threads where proposal_id = proposals.id and (author_id = auth.uid() or responder_id = auth.uid()))
  );

create policy proposals_insert on proposals
  for insert to authenticated
  with check (author_id = auth.uid() and status = 'open');

create policy threads_select on threads
  for select to authenticated
  using (author_id = auth.uid() or responder_id = auth.uid());

create policy threads_update on threads
  for update to authenticated
  using (author_id = auth.uid() or responder_id = auth.uid())
  with check (author_id = auth.uid() or responder_id = auth.uid());

create policy messages_select on messages
  for select to authenticated
  using (
    exists (
      select 1 from threads
      where threads.id = messages.thread_id
        and (threads.author_id = auth.uid() or threads.responder_id = auth.uid())
    )
  );

create policy messages_insert on messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from threads
      where threads.id = thread_id
        and threads.closed = false
        and (threads.author_id = auth.uid() or threads.responder_id = auth.uid())
    )
  );

create policy translations_select on translations
  for select to authenticated
  using (
    exists (
      select 1
      from messages
      join threads on threads.id = messages.thread_id
      where messages.id = translations.message_id
        and (threads.author_id = auth.uid() or threads.responder_id = auth.uid())
    )
  );

create policy blocks_select on blocks
  for select to authenticated
  using (blocker_id = auth.uid() or blocked_id = auth.uid());

create policy blocks_insert on blocks
  for insert to authenticated
  with check (blocker_id = auth.uid());

create policy reports_insert on reports
  for insert to authenticated
  with check (reporter_id = auth.uid());

create or replace function claim_proposal(proposal uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  tid uuid;
  author uuid;
  opening text;
begin
  if auth.uid() is null then
    raise exception 'forbidden';
  end if;
  if coalesce((select banned from profiles where id = auth.uid()), true) then
    raise exception 'banned';
  end if;

  update proposals
    set status = 'claimed'
    where id = proposal
      and status = 'open'
      and author_id <> auth.uid()
    returning author_id, body into author, opening;

  if author is null then
    raise exception 'unavailable';
  end if;

  insert into threads (proposal_id, author_id, responder_id)
    values (proposal, author, auth.uid())
    returning id into tid;

  insert into messages (thread_id, author_id, body)
    values (tid, author, opening);

  return tid;
end;
$$;

create or replace function public.account_id_for_code(session_code text)
returns uuid
language sql
stable
security definer
set search_path = public, auth, extensions
as $$
  select id from auth.users
  where email = encode(extensions.digest(lower(btrim(session_code)), 'sha256'), 'hex') || '@session.diskuti'
$$;

revoke all on function shares_thread(uuid, uuid) from public;
grant execute on function shares_thread(uuid, uuid) to authenticated;
revoke all on function claim_proposal(uuid) from public;
grant execute on function claim_proposal(uuid) to authenticated;
revoke all on function public.account_id_for_code(text) from public, anon, authenticated;
grant execute on function public.account_id_for_code(text) to service_role;

grant select, update on profiles to authenticated;
grant select, insert on proposals to authenticated;
grant select, update on threads to authenticated;
grant select, insert on messages to authenticated;
grant select on translations to authenticated;
grant select, insert on blocks to authenticated;
grant insert on reports to authenticated;

alter publication supabase_realtime add table profiles, proposals, threads, messages;
