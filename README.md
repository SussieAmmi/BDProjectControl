# BD Project Hub

App de gestión de proyectos comerciales conectada a Supabase.

## Setup local

```bash
# 1. Instalar dependencias
npm install

# 2. Crear archivo de variables de entorno
cp .env.example .env

# 3. Editar .env con tus credenciales de Supabase
VITE_SUPABASE_URL=https://yhwkhglrigakwercpjpv.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key

# 4. Correr en desarrollo
npm run dev

# 5. Build para producción
npm run build
```

## Deploy en Netlify

1. Sube el proyecto a GitHub
2. Conecta el repo en Netlify (Import from Git)
3. En **Site Settings → Environment Variables** agrega:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Netlify corre `npm run build` automáticamente

## Deploy en Vercel

1. Sube el proyecto a GitHub
2. Importa en Vercel
3. En **Settings → Environment Variables** agrega las mismas variables
4. Vercel detecta Vite automáticamente

## Estructura

```
bd-hub/
├── index.html          # Entry point
├── src/
│   ├── main.js         # Lógica principal
│   ├── supabase.js     # Cliente Supabase (usa env vars)
│   ├── db.js           # Todas las operaciones de BD
│   ├── helpers.js      # Utilidades compartidas
│   └── style.css       # Estilos
├── .env.example        # Template de variables de entorno
├── .gitignore          # Nunca commitear .env
├── netlify.toml        # Config Netlify
├── vercel.json         # Config Vercel
└── vite.config.js      # Config Vite
```

## Tablas en Supabase (SQL)

Ejecuta esto en el SQL Editor de Supabase si no lo has hecho:

```sql
create table projects (
  id text primary key,
  nombre text, pm text, equipos text,
  inicio text, deadline text, avance integer default 0,
  estado text, prioridad text, hito text, hito_fecha text,
  budget numeric default 0, comprometido numeric default 0, ejercido numeric default 0,
  workroom text, notas text,
  created_at timestamptz default now()
);

create table tasks (
  id bigint generated always as identity primary key,
  proj_id text references projects(id) on delete cascade,
  nombre text, desc text, responsable text, equipo text,
  fecha_est text, deadline text, estado text, prioridad text,
  avance integer default 0, notas text,
  created_at timestamptz default now()
);

create table milestones (
  id bigint generated always as identity primary key,
  proj_id text, fecha text, desc text, responsable text, estado text,
  created_at timestamptz default now()
);

create table risks (
  id bigint generated always as identity primary key,
  proj_id text, nivel text, desc text, owner text, accion text, estado text,
  created_at timestamptz default now()
);

alter table projects   enable row level security;
alter table tasks      enable row level security;
alter table milestones enable row level security;
alter table risks      enable row level security;

create policy "public" on projects   for all using (true) with check (true);
create policy "public" on tasks      for all using (true) with check (true);
create policy "public" on milestones for all using (true) with check (true);
create policy "public" on risks      for all using (true) with check (true);
```
