-- ============================================================
-- CyberTrace - 002: extra columns the app needs for scan results
--
-- The app shows a title, a list of exposed data and a linked tip for each
-- finding, and lets users tick tips off. 001 had no columns for these.
--
-- How to run: Supabase dashboard -> SQL Editor -> paste this file -> Run.
-- Run AFTER 001_initial_schema.sql. Safe to run once.
-- ============================================================

alter table public.scan_results
  add column if not exists title    text,
  add column if not exists exposed  text[] not null default '{}',
  add column if not exists tip_key  text;

alter table public.recommendations
  add column if not exists tip_key    text,
  add column if not exists priority   text check (priority in ('LOW', 'MEDIUM', 'HIGH')),
  add column if not exists completed  boolean not null default false;

-- Writes still go through the backend (service role), so no new grants or
-- RLS policies are needed: users can keep reading these columns as before.
