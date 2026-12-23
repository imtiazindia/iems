create table if not exists students(
 id integer generated always as identity primary key,
 admission text not null unique,
 identity_key text not null unique
);
create table if not exists people(
 id integer generated always as identity primary key,
 name text not null, role text not null, pin text unique not null,
 student int references students, active boolean not null default true,
 details jsonb not null default '{}'
);
create unique index if not exists family on people(student) where role='Family';
create table if not exists profiles(
 student int references students, year int not null, data jsonb not null,
 revision int not null default 1, primary key(student,year)
);
create table if not exists entries(
 seq integer generated always as identity primary key, uid text not null,
 student int, year int not null, kind text not null, data jsonb not null,
 author int references people not null, at timestamptz not null default now(),
 foreign key(student,year) references profiles(student,year)
);
create index if not exists history on entries(uid,seq desc);
create table if not exists files(
 id text primary key, student int not null references students, year int not null,
 category text not null, filename text not null, bytes bytea not null, at timestamptz default now()
);
create table if not exists audit(
 id integer generated always as identity primary key, actor int references people,
 action text not null, target text not null, at timestamptz not null default now()
);
create table if not exists sessions(
 token text primary key, person int references people, expiry timestamptz not null
);
create table if not exists limits(ip text primary key, since timestamptz not null, tries int not null);
