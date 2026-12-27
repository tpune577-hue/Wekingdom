-- รันซ้ำได้ เซิร์ฟเวอร์รันให้เองตอนเริ่ม
-- schema "realm" ไม่ได้เปิดผ่าน Data API ของ Supabase และปิดสิทธิ์/เปิด RLS ไว้อีกชั้น มีแค่เซิร์ฟเวอร์เกมที่เข้าถึงได้
create schema if not exists realm;
revoke all on schema realm from public;

create table if not exists realm.saves (
  kind text not null check (kind in ('chars', 'plots', 'gathered')),
  key text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (kind, key)
);
alter table realm.saves enable row level security;

-- แถวเดียว: เซิร์ฟเวอร์ตัวไหนมีสิทธิ์เขียนเซฟ กันตัวเก่ากับตัวใหม่เขียนทับกันตอน deploy
create table if not exists realm.server (
  id int primary key check (id = 1),
  owner text,
  next text,
  beat timestamptz not null default now()
);
alter table realm.server enable row level security;
insert into realm.server (id) values (1) on conflict do nothing;
