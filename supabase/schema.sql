-- GadgetVault Supabase Schema (Postgres + Storage + RLS)
-- Run this in your Supabase SQL Editor when you are ready to connect Supabase.

-- 1. Tables
create table if not exists public.gadgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  brand text not null default '',
  model text not null default '',
  category text not null default 'Other',
  serial_number text not null default '',
  purchase_date date not null,
  warranty_expiry_date date,
  warranty_type text not null default 'standard'
    check (warranty_type in ('standard', 'extended', 'lifetime', 'none')),
  purchase_price numeric(12, 2),
  currency text not null default 'INR',
  retailer text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gadget_attachments (
  id uuid primary key default gen_random_uuid(),
  gadget_id uuid not null references public.gadgets(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  url text not null,
  file_type text not null check (file_type in ('photo', 'document')),
  mime_type text not null default 'application/octet-stream',
  size bigint not null default 0,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_gadgets_user_id on public.gadgets(user_id);
create index if not exists idx_gadgets_expiry on public.gadgets(warranty_expiry_date);
create index if not exists idx_attachments_gadget_id on public.gadget_attachments(gadget_id);

-- 2. Auto-update updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_gadgets_updated_at on public.gadgets;
create trigger trg_gadgets_updated_at
before update on public.gadgets
for each row execute function public.set_updated_at();

-- 3. Enable Row Level Security (RLS)
alter table public.gadgets enable row level security;
alter table public.gadget_attachments enable row level security;

-- Gadgets policies (authenticated owner access)
create policy "Users can view own gadgets"
  on public.gadgets for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own gadgets"
  on public.gadgets for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own gadgets"
  on public.gadgets for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own gadgets"
  on public.gadgets for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Attachments policies
create policy "Users can view own attachments"
  on public.gadget_attachments for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own attachments"
  on public.gadget_attachments for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own attachments"
  on public.gadget_attachments for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own attachments"
  on public.gadget_attachments for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Storage Bucket for Photos & Documents
insert into storage.buckets (id, name, public)
values ('gadget-files', 'gadget-files', false)
on conflict (id) do nothing;

-- Storage RLS (INSERT + SELECT + UPDATE + DELETE for upsert & management)
create policy "Users can view own gadget files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'gadget-files' and (select auth.uid())::text = (storage.foldername(name))[1]);

create policy "Users can upload own gadget files"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'gadget-files' and (select auth.uid())::text = (storage.foldername(name))[1]);

create policy "Users can update own gadget files"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'gadget-files' and (select auth.uid())::text = (storage.foldername(name))[1])
  with check (bucket_id = 'gadget-files' and (select auth.uid())::text = (storage.foldername(name))[1]);

create policy "Users can delete own gadget files"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'gadget-files' and (select auth.uid())::text = (storage.foldername(name))[1]);
