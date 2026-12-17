-- Company Key Contacts
-- ====================
-- Stores key people associated with each company (CEO, CFO, GC, etc.)
-- All information must come from public sources only.

create table if not exists company_contacts (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies(id) on delete cascade,
  full_name     text not null,
  role          text not null,            -- e.g. CEO, CFO, General Counsel, Head of Financing
  education     text,                     -- e.g. HEC Paris, Sciences Po, Harvard Law School
  hobbies       text,                     -- e.g. sailing, art collecting, marathon
  linkedin_url  text,
  email         text,                     -- public/professional email only
  phone         text,                     -- public/professional phone only
  notes         text,
  source        text,                     -- where this info was found (LinkedIn, annual report, etc.)
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index idx_contacts_company on company_contacts (company_id);

-- RLS policies
alter table company_contacts enable row level security;

create policy "Allow public read on company_contacts"
  on company_contacts for select
  to anon, authenticated
  using (true);

create policy "Allow public insert on company_contacts"
  on company_contacts for insert
  to anon, authenticated
  with check (true);

create policy "Allow public update on company_contacts"
  on company_contacts for update
  to anon, authenticated
  using (true);

create policy "Allow public delete on company_contacts"
  on company_contacts for delete
  to anon, authenticated
  using (true);
