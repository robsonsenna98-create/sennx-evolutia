
create type public.app_role as enum ('super_admin','company_admin','agent');

create table public.plans (id uuid primary key default gen_random_uuid(), name text not null, price_cents int not null default 0, max_users int not null default 3, max_leads int not null default 1000, features text[] not null default '{}', created_at timestamptz not null default now());
create table public.companies (id uuid primary key default gen_random_uuid(), name text not null, plan_id uuid references public.plans(id), status text not null default 'trial', created_at timestamptz not null default now());
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, company_id uuid references public.companies(id) on delete set null, full_name text, email text, created_at timestamptz not null default now());
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role app_role not null, unique(user_id, role));

create table public.leads (id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade, name text not null, phone text, email text, stage text not null default 'novo', value numeric not null default 0, score int not null default 0, source text, next_step text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.conversations (id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade, lead_id uuid references public.leads(id) on delete set null, contact_name text not null, phone text, eva_active boolean not null default true, last_message_at timestamptz not null default now(), created_at timestamptz not null default now());
create table public.messages (id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade, conversation_id uuid not null references public.conversations(id) on delete cascade, sender text not null, body text not null, created_at timestamptz not null default now());
create table public.campaigns (id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade, name text not null, channel text not null default 'whatsapp', target_stage text, message text not null default '', status text not null default 'rascunho', total int not null default 0, sent int not null default 0, failed int not null default 0, created_at timestamptz not null default now());
create table public.agent_settings (company_id uuid primary key references public.companies(id) on delete cascade, name text not null default 'Eva', tone text not null default 'consultivo', script text not null default '', updated_at timestamptz not null default now());
create table public.integrations (id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade, provider text not null, status text not null default 'desconectado', config jsonb not null default '{}', updated_at timestamptz not null default now(), unique(company_id, provider));
create table public.invoices (id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade, reference_month date not null, amount_cents int not null, status text not null default 'pendente', due_date date not null, created_at timestamptz not null default now());

grant select on public.plans to anon, authenticated;
grant select, insert, update, delete on public.plans, public.companies, public.profiles, public.leads, public.conversations, public.messages, public.campaigns, public.agent_settings, public.integrations, public.invoices to authenticated;
grant select on public.user_roles to authenticated;
grant all on public.plans, public.companies, public.profiles, public.user_roles, public.leads, public.conversations, public.messages, public.campaigns, public.agent_settings, public.integrations, public.invoices to service_role;

create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
create or replace function public.current_company_id() returns uuid language sql stable security definer set search_path = public as $$ select company_id from public.profiles where id = auth.uid() $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.current_company_id() from public, anon;
grant execute on function public.current_company_id() to authenticated, service_role;

alter table public.plans enable row level security;
alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.leads enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.campaigns enable row level security;
alter table public.agent_settings enable row level security;
alter table public.integrations enable row level security;
alter table public.invoices enable row level security;

create policy "plans read" on public.plans for select to anon, authenticated using (true);
create policy "plans admin" on public.plans for all to authenticated using (public.has_role(auth.uid(),'super_admin')) with check (public.has_role(auth.uid(),'super_admin'));
create policy "companies read" on public.companies for select to authenticated using (id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "companies admin" on public.companies for all to authenticated using (public.has_role(auth.uid(),'super_admin')) with check (public.has_role(auth.uid(),'super_admin'));
create policy "profiles read" on public.profiles for select to authenticated using (id = auth.uid() or company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "profiles self update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and company_id is not distinct from public.current_company_id());
create policy "profiles admin" on public.profiles for all to authenticated using (public.has_role(auth.uid(),'super_admin')) with check (public.has_role(auth.uid(),'super_admin'));
create policy "roles read" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'super_admin'));

create policy "tenant leads" on public.leads for all to authenticated using (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin')) with check (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "tenant conversations" on public.conversations for all to authenticated using (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin')) with check (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "tenant messages" on public.messages for all to authenticated using (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin')) with check (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "tenant campaigns" on public.campaigns for all to authenticated using (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin')) with check (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "tenant agent" on public.agent_settings for all to authenticated using (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin')) with check (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "tenant integrations" on public.integrations for all to authenticated using ((company_id = public.current_company_id() and (public.has_role(auth.uid(),'company_admin'))) or public.has_role(auth.uid(),'super_admin')) with check ((company_id = public.current_company_id() and public.has_role(auth.uid(),'company_admin')) or public.has_role(auth.uid(),'super_admin'));
create policy "tenant invoices read" on public.invoices for select to authenticated using (company_id = public.current_company_id() or public.has_role(auth.uid(),'super_admin'));
create policy "invoices admin" on public.invoices for all to authenticated using (public.has_role(auth.uid(),'super_admin')) with check (public.has_role(auth.uid(),'super_admin'));

insert into public.plans (name, price_cents, max_users, max_leads, features) values
('Start', 29700, 3, 1000, array['CRM Kanban','Caixa de WhatsApp','Agente Eva básico']),
('Growth', 69700, 10, 10000, array['Tudo do Start','Campanhas de disparo','Qualificação por score','Ligações via Twilio']),
('Scale', 149700, 50, 100000, array['Tudo do Growth','Múltiplos números','Roteiros avançados da Eva','Suporte prioritário']);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare cid uuid; invited uuid;
begin
  invited := nullif(new.raw_app_meta_data->>'company_id','')::uuid;
  if invited is null then
    insert into public.companies (name, plan_id, status) values (coalesce(nullif(new.raw_user_meta_data->>'company_name',''), 'Minha empresa'), (select id from public.plans where name='Start' limit 1), 'trial') returning id into cid;
    insert into public.user_roles (user_id, role) values (new.id, 'company_admin');
    insert into public.agent_settings (company_id) values (cid);
  else
    cid := invited;
    insert into public.user_roles (user_id, role) values (new.id, coalesce((new.raw_app_meta_data->>'role')::app_role, 'agent'));
  end if;
  insert into public.profiles (id, company_id, full_name, email) values (new.id, cid, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'), new.email);
  if not exists (select 1 from public.user_roles where role='super_admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'super_admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
