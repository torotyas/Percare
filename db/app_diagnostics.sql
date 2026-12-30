-- © 2026 凱波工作室 Kaibo Studio
-- 寵物健康護照 NV-02 診斷紀錄與意見回饋資料表（Neon Postgres，測試與正式資料庫分開套用）
-- RLS 開啟且無任何公開政策、收回 PUBLIC 權限；僅由 Vercel 伺服器端透過 DATABASE_URL 寫入。

create table if not exists public.app_diagnostics (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('error', 'report')),
  category text not null default 'other'
    check (category in ('js','promise','resource','ai','boot','report','other')),
  code text not null default '',
  message text not null default '',
  stack text not null default '',
  description text not null default '',
  reply_email text default null,
  app_version text not null default '',
  platform text not null default 'unknown'
    check (platform in ('web','ios-app','android-app','android-twa','ios-web','android-web','desktop','unknown')),
  locale text not null default '',
  route text not null default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists app_diagnostics_created_idx
  on public.app_diagnostics (created_at desc);

alter table public.app_diagnostics enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'app_diagnostics' loop
    execute format('drop policy if exists %I on public.app_diagnostics', p.policyname);
  end loop;
end $$;

revoke all on public.app_diagnostics from public;

create or replace function public.app_diagnostics_scrub(p_text text, p_max int)
returns text language sql immutable set search_path = public as $$
  select left(
    regexp_replace(
    regexp_replace(
    regexp_replace(
    regexp_replace(
    regexp_replace(
    regexp_replace(
    regexp_replace(
    regexp_replace(coalesce(p_text, ''),
      'eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}(\.[A-Za-z0-9_-]*)?', '[token]', 'g'),
      'Bearer\s+[A-Za-z0-9._~+/-]+=*', 'Bearer [token]', 'gi'),
      '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[email]', 'g'),
      '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '[id]', 'g'),
      '\m\d{15}\M', '[chip]', 'g'),
      '(?:\+?886[-\s]?|0)9\d{2}[-\s]?\d{3}[-\s]?\d{3}', '[phone]', 'g'),
      '\m[0-9a-fA-F]{32,}\M', '[hex]', 'g'),
      '(access_token|refresh_token|id_token|token|secret|password|apikey)\s*[:=]\s*\S+', '\1=[removed]', 'gi'),
    greatest(p_max, 0));
$$;

revoke all on function public.app_diagnostics_scrub(text, int) from public;

create or replace function public.app_diagnostics_before_insert()
returns trigger language plpgsql set search_path = public as $$
begin
  new.code := left(regexp_replace(coalesce(new.code, ''), '[^A-Za-z0-9_.:-]', '', 'g'), 48);
  new.message := public.app_diagnostics_scrub(new.message, 300);
  new.stack := public.app_diagnostics_scrub(new.stack, 1500);
  new.description := case when new.kind = 'report'
    then public.app_diagnostics_scrub(new.description, 1000) else '' end;
  new.reply_email := case when new.kind = 'report'
    then nullif(left(trim(coalesce(new.reply_email, '')), 120), '') else null end;
  return new;
end $$;

revoke all on function public.app_diagnostics_before_insert() from public;

drop trigger if exists app_diagnostics_scrub_trg on public.app_diagnostics;
create trigger app_diagnostics_scrub_trg
  before insert on public.app_diagnostics
  for each row execute function public.app_diagnostics_before_insert();

-- 保存期限與手動清理（正式資料未經 Kai 確認不得刪除；需要時再手動執行）：
-- delete from public.app_diagnostics where created_at < now() - interval '90 days';
