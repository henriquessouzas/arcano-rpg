-- Biblioteca: livros do site (regras, livro do mestre, história do mundo) divididos em capítulos.
-- O conteúdo mora só no banco; o repositório cria os livros vazios.
-- Quem lê: todo usuário logado vê os livros e capítulos "todos"; o que é "mestres" só aparece
-- para quem é mestre ou co-mestre de alguma mesa. Quem escreve: só editores da biblioteca.

create type public.library_audience as enum ('todos', 'mestres');

-- ---------------------------------------------------------------------------
-- Editores: concedidos pelo SQL Editor (service role); a API não dá esse papel.
-- ---------------------------------------------------------------------------

create table public.library_editors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function private.is_library_editor()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.library_editors where user_id = (select auth.uid())
  );
$$;

-- Mestre ou co-mestre de pelo menos uma mesa: pode ler o que é só para mestres.
create or replace function private.is_gm_anywhere()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.campaign_members
    where user_id = (select auth.uid()) and role in ('mestre', 'comestre')
  );
$$;

revoke all on function private.is_library_editor(), private.is_gm_anywhere() from public, anon;
grant execute on function private.is_library_editor(), private.is_gm_anywhere() to authenticated;

-- ---------------------------------------------------------------------------
-- Livros e capítulos
-- ---------------------------------------------------------------------------

create table public.library_books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 1 and 120),
  summary text not null default '' check (char_length(summary) <= 1000),
  audience public.library_audience not null default 'todos',
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger library_books_touch before update on public.library_books
  for each row execute function private.touch_updated_at();

create table public.library_pages (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.library_books (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(title) between 1 and 160),
  -- Markdown. O site renderiza sem HTML cru.
  body text not null default '' check (char_length(body) <= 400000),
  audience public.library_audience not null default 'todos',
  position integer not null default 0,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('portuguese', title), 'A') ||
    setweight(to_tsvector('portuguese', body), 'B')
  ) stored,
  unique (book_id, slug)
);

create index library_pages_book_idx on public.library_pages (book_id, position);
create index library_pages_search_idx on public.library_pages using gin (search);

create trigger library_pages_touch before update on public.library_pages
  for each row execute function private.touch_updated_at();

-- Um capítulo aparece se o livro aparece e, quando é só para mestres, se o usuário mestra.
create or replace function private.can_read_audience(p_audience public.library_audience)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_audience = 'todos' or private.is_gm_anywhere() or private.is_library_editor();
$$;

revoke all on function private.can_read_audience(public.library_audience) from public, anon;
grant execute on function private.can_read_audience(public.library_audience) to authenticated;

alter table public.library_editors enable row level security;
alter table public.library_books enable row level security;
alter table public.library_pages enable row level security;

create policy library_editors_select on public.library_editors for select to authenticated
  using (user_id = (select auth.uid()));

create policy library_books_select on public.library_books for select to authenticated
  using ((select private.can_read_audience(audience)));
create policy library_books_insert on public.library_books for insert to authenticated
  with check ((select private.is_library_editor()));
create policy library_books_update on public.library_books for update to authenticated
  using ((select private.is_library_editor()))
  with check ((select private.is_library_editor()));
create policy library_books_delete on public.library_books for delete to authenticated
  using ((select private.is_library_editor()));

create policy library_pages_select on public.library_pages for select to authenticated
  using (
    (select private.can_read_audience(audience))
    and exists (select 1 from public.library_books b where b.id = library_pages.book_id)
  );
create policy library_pages_insert on public.library_pages for insert to authenticated
  with check ((select private.is_library_editor()) and updated_by = (select auth.uid()));
create policy library_pages_update on public.library_pages for update to authenticated
  using ((select private.is_library_editor()))
  with check ((select private.is_library_editor()) and updated_by = (select auth.uid()));
create policy library_pages_delete on public.library_pages for delete to authenticated
  using ((select private.is_library_editor()));

revoke all on public.library_editors, public.library_books, public.library_pages from anon;
grant select on public.library_editors to authenticated;
grant select, insert, update, delete on public.library_books, public.library_pages to authenticated;

-- ---------------------------------------------------------------------------
-- Busca: roda com a RLS de quem pergunta (security invoker).
-- O trecho marca os termos achados com « e », que o site destaca sem HTML.
-- ---------------------------------------------------------------------------

create or replace function public.search_library(q text)
returns table (
  page_id uuid,
  book_slug text,
  book_title text,
  page_slug text,
  page_title text,
  snippet text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with query as (select websearch_to_tsquery('portuguese', left(q, 200)) as tsq)
  select
    p.id,
    b.slug,
    b.title,
    p.slug,
    p.title,
    ts_headline(
      'portuguese', p.body, query.tsq,
      'StartSel=«, StopSel=», MaxWords=30, MinWords=12, MaxFragments=2, FragmentDelimiter=" … "'
    ),
    ts_rank(p.search, query.tsq)
  from public.library_pages p
  join public.library_books b on b.id = p.book_id
  cross join query
  where p.search @@ query.tsq
  order by ts_rank(p.search, query.tsq) desc, b.position, p.position
  limit 30;
$$;

revoke all on function public.search_library(text) from public, anon;
grant execute on function public.search_library(text) to authenticated;

-- Os três livros do site começam vazios; o conteúdo é escrito pelo site.
insert into public.library_books (slug, title, summary, audience, position) values
  ('livro-de-regras', 'Livro de Regras', 'Como jogar: atributos, energias, ranks, técnicas e combate.', 'todos', 1),
  ('livro-do-mestre', 'Livro do Mestre', 'Ferramentas, segredos e orientação para quem conduz a mesa.', 'mestres', 2),
  ('historia-do-mundo', 'História do Mundo', 'A história padrão do mundo, compartilhada por todas as mesas.', 'todos', 3);
