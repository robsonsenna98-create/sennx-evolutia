import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import {
  Bot,
  KanbanSquare,
  Megaphone,
  MessageCircle,
  Phone,
  Plug,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  LogOut,
  Send,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowRight,
  Zap,
  Target,
  Clock,
  Plus,
  DollarSign,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { STAGES, stageLabel, brl } from "@/lib/stages";
import { askEva, sendHumanMessage } from "@/lib/eva.functions";
import { dispatchCampaign } from "@/lib/campaigns.functions";
import {
  connectEvolution,
  checkEvolution,
  saveProvider,
  disconnectProvider,
  listIntegrations,
} from "@/lib/integrations.functions";
import { createCompanyUser } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/")({
  component: Index,
});

const WHATSAPP_LINK = "https://wa.me/5528999726567";

type View = "site" | "login" | "app";

interface Tenant {
  userId: string;
  email: string;
  fullName: string | null;
  companyId: string | null;
  companyName: string | null;
  planName: string | null;
  isSuperAdmin: boolean;
  isCompanyAdmin: boolean;
}

interface Lead {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  stage: string;
  score: number;
  value: number;
  created_at?: string;
}

interface Conversation {
  id: string;
  contact_name: string;
  phone: string | null;
  eva_active: boolean;
  last_message_at: string;
}

interface ChatMessage {
  id: string;
  sender: string;
  body: string;
  created_at: string;
}

interface Campaign {
  id: string;
  name: string;
  message: string;
  channel: string;
  target_stage: string | null;
  status: string;
  total: number;
  sent: number;
  failed: number;
}

interface IntegrationStatus {
  provider: string;
  status: string;
  updated_at: string;
}

interface CompanyRow {
  id: string;
  name: string;
  status: string;
}

function errText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  return "Ocorreu um erro inesperado. Tente novamente.";
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/* ------------------------------------------------------------------ */
/* SITE — landing pública                                              */
/* ------------------------------------------------------------------ */

function SiteView({ onLogin }: { onLogin: () => void }) {
  const [demoName, setDemoName] = useState("");
  const [demoPhone, setDemoPhone] = useState("");
  const [demoCompany, setDemoCompany] = useState("");
  const [demoMsg, setDemoMsg] = useState("");
  const [demoSent, setDemoSent] = useState(false);

  function submitDemo(e: FormEvent) {
    e.preventDefault();
    if (!demoName.trim() || !demoPhone.trim()) return;
    setDemoSent(true);
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-blue-600 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">
              Sennx <span className="text-emerald-600">Evolutia</span>
            </span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#eva" className="hover:text-emerald-600">Agente Eva</a>
            <a href="#crm" className="hover:text-emerald-600">CRM</a>
            <a href="#campanhas" className="hover:text-emerald-600">Campanhas</a>
            <a href="#oferta" className="hover:text-emerald-600">Oferta</a>
          </nav>
          <Button onClick={onLogin} className="bg-emerald-600 hover:bg-emerald-700">
            Entrar no sistema
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-gradient-to-br from-emerald-600 via-emerald-700 to-blue-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <Badge className="bg-white/20 text-white hover:bg-white/20">CRM e SDR com IA</Badge>
          <h1 className="mt-4 max-w-2xl text-4xl font-extrabold leading-tight md:text-5xl">
            Sua vendedora de IA no WhatsApp, vendendo enquanto você dorme.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-emerald-50">
            A Eva responde na hora, qualifica cada lead de 0 a 100, apresenta sua oferta,
            contorna objeções e fecha vendas — tudo organizado no CRM da Sennx Evolutia.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#oferta">
              <Button size="lg" className="bg-white text-emerald-700 hover:bg-emerald-50">
                Quero a Sennx por R$ 1.997 <ArrowRight className="h-4 w-4" />
              </Button>
            </a>
            <a href="#demo">
              <Button size="lg" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white">
                Pedir uma demonstração
              </Button>
            </a>
          </div>
          <div className="mt-10 grid grid-cols-3 gap-3 text-center md:max-w-lg">
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-2xl font-bold">24h</p>
              <p className="text-xs text-emerald-100">atendimento por dia</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-2xl font-bold">0–100</p>
              <p className="text-xs text-emerald-100">pontuação do lead</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <p className="text-2xl font-bold">7</p>
              <p className="text-xs text-emerald-100">etapas no funil</p>
            </div>
          </div>
        </div>
      </section>

      {/* Eva */}
      <section id="eva" className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-3xl font-bold">Conheça a Eva, sua SDR com IA</h2>
        <p className="mt-2 max-w-2xl text-slate-600">
          A Eva é a agente de vendas da Sennx. Ela atende no WhatsApp da sua empresa como uma
          vendedora de verdade — e nunca deixa um cliente sem resposta.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Zap, title: "Responde na hora", text: "Atendimento imediato no WhatsApp, 24 horas por dia, 7 dias por semana." },
            { icon: Target, title: "Qualifica de 0 a 100", text: "Cada lead recebe uma pontuação conforme o interesse e o perfil de compra." },
            { icon: TrendingUp, title: "Apresenta e fecha", text: "Mostra a oferta cadastrada, contorna objeções e registra a venda fechada." },
            { icon: Users, title: "Passa para o humano", text: "Quando pedem uma pessoa, desconto fora do preço ou há reclamação, ela chama você." },
          ].map((f) => (
            <Card key={f.title}>
              <CardHeader>
                <f.icon className="h-8 w-8 text-emerald-600" />
                <CardTitle className="text-lg">{f.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-slate-600">{f.text}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* CRM */}
      <section id="crm" className="bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-3xl font-bold">CRM com funil Kanban em 7 etapas</h2>
          <p className="mt-2 max-w-2xl text-slate-600">
            Do primeiro contato ao fechamento, cada lead tem lugar certo — e valor, pontuação e
            próximo passo sempre visíveis.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {STAGES.map((s, i) => (
              <span key={s.id} className="flex items-center gap-2">
                <Badge variant="outline" className="bg-white px-3 py-1.5 text-sm">
                  {i + 1}. {s.label}
                </Badge>
                {i < STAGES.length - 1 && <ArrowRight className="h-4 w-4 text-slate-400" />}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Campanhas + integrações */}
      <section id="campanhas" className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <Megaphone className="h-8 w-8 text-blue-600" />
              <CardTitle>Campanhas de disparo</CardTitle>
              <CardDescription>
                Envie mensagens em massa no WhatsApp ou ligue para os leads de uma etapa do funil.
                Use {"{nome}"} na mensagem para personalizar com o nome de cada lead.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Plug className="h-8 w-8 text-blue-600" />
              <CardTitle>Integrações reais</CardTitle>
              <CardDescription>
                Conecte o WhatsApp da sua empresa via Evolution API (QR code) ou API oficial da
                Meta, e faça ligações com a Twilio. Cada empresa conecta as suas próprias contas.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <KanbanSquare className="h-8 w-8 text-emerald-600" />
              <CardTitle>Multi-empresa (SaaS)</CardTitle>
              <CardDescription>
                Cada empresa cliente tem login próprio e vê somente os seus leads, conversas,
                campanhas e faturas. Funcionários veem apenas a empresa deles.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <ShieldCheck className="h-8 w-8 text-emerald-600" />
              <CardTitle>Sem inventar preço</CardTitle>
              <CardDescription>
                A Eva só apresenta o preço que você cadastrou. Sem oferta registrada, ela não
                inventa valores — ela qualifica e chama o responsável.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>

      {/* Oferta */}
      <section id="oferta" className="bg-gradient-to-br from-blue-700 to-emerald-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <h2 className="text-3xl font-bold">Oferta única — sem mensalidade</h2>
          <p className="mx-auto mt-2 max-w-xl text-blue-100">
            O sistema é desenvolvido e personalizado para a sua empresa, do seu jeito.
          </p>
          <div className="mx-auto mt-8 max-w-md rounded-2xl bg-white p-8 text-slate-900 shadow-xl">
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-600">Pagamento único</p>
            <p className="mt-2 text-5xl font-extrabold">R$ 1.997</p>
            <p className="mt-1 text-slate-600">à vista ou em até 5x de R$ 399,40</p>
            <ul className="mt-6 space-y-2 text-left text-sm">
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> CRM completo com funil Kanban</li>
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> Agente Eva vendendo no WhatsApp</li>
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> Campanhas de WhatsApp e ligação</li>
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> Sistema personalizado para a sua empresa</li>
              <li className="flex gap-2"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> Sem mensalidade</li>
            </ul>
            <a href={WHATSAPP_LINK} target="_blank" rel="noreferrer" className="mt-6 block">
              <Button size="lg" className="w-full bg-emerald-600 hover:bg-emerald-700">
                <MessageCircle className="h-5 w-5" /> Quero a Sennx por R$ 1.997
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Demo */}
      <section id="demo" className="mx-auto max-w-6xl px-4 py-14">
        <div className="mx-auto max-w-lg">
          <h2 className="text-center text-3xl font-bold">Pedir uma demonstração</h2>
          <p className="mt-2 text-center text-slate-600">
            Deixe seus dados e a equipe Sennx Evolutia entra em contato com você.
          </p>
          {demoSent ? (
            <Card className="mt-8 border-emerald-200 bg-emerald-50">
              <CardContent className="pt-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <p className="mt-3 font-semibold">Pedido recebido, {demoName.split(" ")[0]}!</p>
                <p className="mt-1 text-sm text-slate-600">
                  Obrigado pelo interesse na Sennx Evolutia. Se preferir, fale agora mesmo com a
                  nossa equipe no WhatsApp.
                </p>
                <a href={WHATSAPP_LINK} target="_blank" rel="noreferrer" className="mt-4 inline-block">
                  <Button className="bg-emerald-600 hover:bg-emerald-700">
                    <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
                  </Button>
                </a>
              </CardContent>
            </Card>
          ) : (
            <form onSubmit={submitDemo} className="mt-8 space-y-4">
              <div>
                <Label htmlFor="demo-nome">Nome *</Label>
                <Input id="demo-nome" value={demoName} onChange={(e) => setDemoName(e.target.value)} required placeholder="Seu nome" />
              </div>
              <div>
                <Label htmlFor="demo-fone">WhatsApp *</Label>
                <Input id="demo-fone" value={demoPhone} onChange={(e) => setDemoPhone(e.target.value)} required placeholder="(00) 00000-0000" />
              </div>
              <div>
                <Label htmlFor="demo-empresa">Empresa</Label>
                <Input id="demo-empresa" value={demoCompany} onChange={(e) => setDemoCompany(e.target.value)} placeholder="Nome da sua empresa" />
              </div>
              <div>
                <Label htmlFor="demo-msg">Mensagem</Label>
                <Textarea id="demo-msg" value={demoMsg} onChange={(e) => setDemoMsg(e.target.value)} placeholder="Conte o que você precisa..." />
              </div>
              <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700">
                Enviar pedido de demonstração
              </Button>
            </form>
          )}
        </div>
      </section>

      <footer className="border-t py-8 text-center text-sm text-slate-500">
        <p className="flex items-center justify-center gap-2">
          <Clock className="h-4 w-4" /> Sennx Evolutia — CRM e SDR com IA · Atendimento 24 horas
        </p>
        <p className="mt-1">© 2026 Sennx Evolutia. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* LOGIN                                                               */
/* ------------------------------------------------------------------ */

function LoginView({
  envMissing,
  onBack,
  onLoggedIn,
}: {
  envMissing: boolean;
  onBack: () => void;
  onLoggedIn: () => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError("Informe o e-mail e a senha.");
      return;
    }
    setLoading(true);
    try {
      if (isSignUp) {
        const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password });
        if (err) throw err;
        if (data.session) {
          onLoggedIn();
        } else {
          setInfo("Conta criada! Verifique seu e-mail para confirmar o cadastro e depois faça login.");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
        onLoggedIn();
      }
    } catch (e2) {
      const msg = errText(e2);
      if (/invalid login credentials/i.test(msg)) setError("E-mail ou senha incorretos.");
      else if (/email not confirmed/i.test(msg)) setError("E-mail ainda não confirmado. Verifique sua caixa de entrada.");
      else if (/user already registered/i.test(msg)) setError("Este e-mail já tem conta. Use a opção de entrar.");
      else setError(`Não foi possível entrar: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-600 via-emerald-700 to-blue-700 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-blue-600 text-white">
            <Sparkles className="h-6 w-6" />
          </span>
          <CardTitle className="mt-3 text-2xl">Sennx Evolutia</CardTitle>
          <CardDescription>
            {isSignUp
              ? "Crie sua conta para o primeiro acesso ao sistema."
              : "Entre com seu e-mail e senha para acessar o sistema."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {envMissing ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                O sistema ainda não está conectado ao banco de dados (variáveis do Supabase não
                configuradas neste ambiente). O login ficará disponível assim que a conexão for
                configurada no servidor.
              </p>
              <Button variant="outline" className="mt-4 w-full" onClick={onBack}>
                Voltar ao site
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <Label htmlFor="login-email">E-mail</Label>
                <Input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com" />
              </div>
              <div>
                <Label htmlFor="login-senha">Senha</Label>
                <Input id="login-senha" type="password" autoComplete={isSignUp ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sua senha" />
              </div>
              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
              )}
              {info && (
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{info}</p>
              )}
              <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {isSignUp ? "Criar conta" : "Entrar no sistema"}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" className="text-emerald-700 hover:underline" onClick={() => { setIsSignUp(!isSignUp); setError(null); setInfo(null); }}>
                  {isSignUp ? "Já tenho conta — entrar" : "Primeiro acesso — criar conta"}
                </button>
                <button type="button" className="text-slate-500 hover:underline" onClick={onBack}>
                  Voltar ao site
                </button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* APP — área logada                                                   */
/* ------------------------------------------------------------------ */

type AppTab = "dashboard" | "funil" | "conversas" | "campanhas" | "agente" | "integracoes" | "admin";

function AppView({ tenant, onLogout }: { tenant: Tenant; onLogout: () => void }) {
  const [tab, setTab] = useState<AppTab>("dashboard");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Formulário de novo lead
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newValue, setNewValue] = useState("");

  // Conversa aberta
  const [openConv, setOpenConv] = useState<Conversation | null>(null);
  const [chatMsgs, setChatMsgs] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  // Nova campanha
  const [campName, setCampName] = useState("");
  const [campMsg, setCampMsg] = useState("");
  const [campChannel, setCampChannel] = useState("whatsapp");
  const [campStage, setCampStage] = useState("");

  // Agente IA
  const [agentName, setAgentName] = useState("Eva");
  const [agentTone, setAgentTone] = useState("");
  const [agentScript, setAgentScript] = useState("");
  const [agentLoaded, setAgentLoaded] = useState(false);

  // Integrações
  const [evoUrl, setEvoUrl] = useState("");
  const [evoKey, setEvoKey] = useState("");
  const [evoInstance, setEvoInstance] = useState("");
  const [evoQr, setEvoQr] = useState<string | null>(null);
  const [metaToken, setMetaToken] = useState("");
  const [metaPhoneId, setMetaPhoneId] = useState("");
  const [twSid, setTwSid] = useState("");
  const [twToken, setTwToken] = useState("");
  const [twFrom, setTwFrom] = useState("");

  // Admin
  const [admEmail, setAdmEmail] = useState("");
  const [admPass, setAdmPass] = useState("");
  const [admName, setAdmName] = useState("");
  const [admCompany, setAdmCompany] = useState("");
  const [admRole, setAdmRole] = useState("agent");

  const companyId = tenant.companyId;

  async function loadLeads() {
    if (!companyId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("leads")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setLeads((data ?? []) as Lead[]);
    } catch (e) {
      setError(`Não foi possível carregar os leads: ${errText(e)}`);
    } finally {
      setLoading(false);
    }
  }

  async function loadConversations() {
    if (!companyId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("conversations")
        .select("*")
        .eq("company_id", companyId)
        .order("last_message_at", { ascending: false });
      if (err) throw err;
      setConvs((data ?? []) as Conversation[]);
    } catch (e) {
      setError(`Não foi possível carregar as conversas: ${errText(e)}`);
    } finally {
      setLoading(false);
    }
  }

  async function loadCampaigns() {
    if (!companyId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("campaigns")
        .select("*")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setCampaigns((data ?? []) as Campaign[]);
    } catch (e) {
      setError(`Não foi possível carregar as campanhas: ${errText(e)}`);
    } finally {
      setLoading(false);
    }
  }

  async function loadIntegrations() {
    setLoading(true);
    setError(null);
    try {
      const data = await listIntegrations();
      setIntegrations((data ?? []) as IntegrationStatus[]);
    } catch (e) {
      setError(`Não foi possível carregar as integrações: ${errText(e)}`);
    } finally {
      setLoading(false);
    }
  }

  async function loadAgent() {
    if (!companyId || agentLoaded) return;
    try {
      const { data, error: err } = await supabase
        .from("agent_settings")
        .select("*")
        .eq("company_id", companyId)
        .maybeSingle();
      if (err) throw err;
      if (data) {
        setAgentName((data as { name: string }).name ?? "Eva");
        setAgentTone((data as { tone: string }).tone ?? "");
        setAgentScript((data as { script: string }).script ?? "");
      }
      setAgentLoaded(true);
    } catch (e) {
      setError(`Não foi possível carregar as configurações da agente: ${errText(e)}`);
    }
  }

  async function loadCompanies() {
    try {
      const { data, error: err } = await supabase.from("companies").select("id, name, status").order("name");
      if (err) throw err;
      setCompanies((data ?? []) as CompanyRow[]);
    } catch (e) {
      setError(`Não foi possível listar as empresas: ${errText(e)}`);
    }
  }

  useEffect(() => {
    setNotice(null);
    if (tab === "dashboard") {
      void loadLeads();
      void loadConversations();
      void loadCampaigns();
    }
    if (tab === "funil") void loadLeads();
    if (tab === "conversas") void loadConversations();
    if (tab === "campanhas") void loadCampaigns();
    if (tab === "agente") void loadAgent();
    if (tab === "integracoes") void loadIntegrations();
    if (tab === "admin") void loadCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function createLead(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !newName.trim()) return;
    setError(null);
    try {
      const { error: err } = await supabase.from("leads").insert({
        company_id: companyId,
        name: newName.trim(),
        phone: newPhone.trim() || null,
        email: newEmail.trim() || null,
        value: Number(newValue) || 0,
        stage: "novo",
        score: 0,
      });
      if (err) throw err;
      setNewName(""); setNewPhone(""); setNewEmail(""); setNewValue("");
      setNotice("Lead criado com sucesso.");
      await loadLeads();
    } catch (e2) {
      setError(`Não foi possível criar o lead: ${errText(e2)}`);
    }
  }

  async function moveLead(leadId: string, stage: string) {
    setError(null);
    try {
      const { error: err } = await supabase.from("leads").update({ stage }).eq("id", leadId);
      if (err) throw err;
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage } : l)));
    } catch (e) {
      setError(`Não foi possível mover o lead: ${errText(e)}`);
    }
  }

  async function openConversation(c: Conversation) {
    setOpenConv(c);
    setChatMsgs([]);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", c.id)
        .order("created_at", { ascending: true });
      if (err) throw err;
      setChatMsgs((data ?? []) as ChatMessage[]);
    } catch (e) {
      setError(`Não foi possível abrir a conversa: ${errText(e)}`);
    }
  }

  async function sendReply() {
    if (!openConv || !reply.trim()) return;
    setSending(true);
    setError(null);
    try {
      await sendHumanMessage({ data: { conversationId: openConv.id, body: reply.trim() } });
      setReply("");
      setNotice("Mensagem enviada.");
      await openConversation(openConv);
    } catch (e) {
      setError(`Não foi possível enviar a mensagem: ${errText(e)}`);
    } finally {
      setSending(false);
    }
  }

  async function askEvaNow() {
    if (!openConv) return;
    setSending(true);
    setError(null);
    try {
      await askEva({ data: { conversationId: openConv.id } });
      setNotice("Eva respondeu. Atualizando a conversa...");
      await openConversation(openConv);
    } catch (e) {
      setError(`A Eva não conseguiu responder agora: ${errText(e)}`);
    } finally {
      setSending(false);
    }
  }

  async function createCampaign(e: FormEvent) {
    e.preventDefault();
    if (!companyId || !campName.trim() || !campMsg.trim()) return;
    setError(null);
    try {
      const { error: err } = await supabase.from("campaigns").insert({
        company_id: companyId,
        name: campName.trim(),
        message: campMsg.trim(),
        channel: campChannel,
        target_stage: campStage || null,
        status: "rascunho",
      });
      if (err) throw err;
      setCampName(""); setCampMsg(""); setCampStage("");
      setNotice("Campanha criada. Clique em “Disparar” para enviar.");
      await loadCampaigns();
    } catch (e2) {
      setError(`Não foi possível criar a campanha: ${errText(e2)}`);
    }
  }

  async function dispatch(c: Campaign) {
    setError(null);
    setNotice(null);
    try {
      const r = await dispatchCampaign({ data: { campaignId: c.id } });
      setNotice(`Disparo concluído: ${r.sent} enviado(s) de ${r.total} lead(s)${r.noProvider ? " — nenhuma integração de envio conectada" : ""}.`);
      await loadCampaigns();
    } catch (e) {
      setError(`Não foi possível disparar a campanha: ${errText(e)}`);
    }
  }

  async function saveAgent(e: FormEvent) {
    e.preventDefault();
    if (!companyId) return;
    setError(null);
    try {
      const { error: err } = await supabase.from("agent_settings").upsert({
        company_id: companyId,
        name: agentName.trim() || "Eva",
        tone: agentTone,
        script: agentScript,
        updated_at: new Date().toISOString(),
      });
      if (err) throw err;
      setAgentLoaded(true);
      setNotice("Configurações da agente salvas.");
    } catch (e2) {
      setError(`Não foi possível salvar a agente: ${errText(e2)}`);
    }
  }

  async function connectEvo(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setEvoQr(null);
    try {
      const r = await connectEvolution({
        data: { url: evoUrl.trim(), api_key: evoKey.trim(), instance: evoInstance.trim(), origin: window.location.origin },
      });
      if (!r.ok) {
        setError(`Falha ao conectar o Evolution: ${r.error ?? "erro desconhecido"}`);
        return;
      }
      if (r.qr) {
        setEvoQr(r.qr);
        setNotice("Escaneie o QR code com o WhatsApp da empresa para conectar.");
      } else {
        setNotice("Evolution conectado. Verifique o status.");
      }
      await loadIntegrations();
    } catch (e2) {
      setError(`Falha ao conectar o Evolution: ${errText(e2)}`);
    }
  }

  async function checkEvo() {
    setError(null);
    try {
      const r = await checkEvolution();
      setNotice(`Status do WhatsApp (Evolution): ${r.state}`);
      await loadIntegrations();
    } catch (e) {
      setError(`Não foi possível verificar o status: ${errText(e)}`);
    }
  }

  async function saveMeta(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const r = await saveProvider({ data: { provider: "meta", token: metaToken.trim(), phone_number_id: metaPhoneId.trim() } });
      setNotice(r.ok ? "Meta (WhatsApp oficial) conectada." : `Meta recusou as credenciais: ${r.error ?? "verifique o token e o phone_number_id"}`);
      await loadIntegrations();
    } catch (e2) {
      setError(`Não foi possível salvar a Meta: ${errText(e2)}`);
    }
  }

  async function saveTwilio(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const r = await saveProvider({ data: { provider: "twilio", account_sid: twSid.trim(), auth_token: twToken.trim(), from_number: twFrom.trim() } });
      setNotice(r.ok ? "Twilio conectada." : `Twilio recusou as credenciais: ${r.error ?? "verifique os dados"}`);
      await loadIntegrations();
    } catch (e2) {
      setError(`Não foi possível salvar a Twilio: ${errText(e2)}`);
    }
  }

  async function disconnect(provider: string) {
    setError(null);
    try {
      await disconnectProvider({ data: { provider: provider as "evolution" | "meta" | "twilio" } });
      setNotice(`Integração ${provider} desconectada.`);
      await loadIntegrations();
    } catch (e) {
      setError(`Não foi possível desconectar: ${errText(e)}`);
    }
  }

  async function createUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const r = await createCompanyUser({
        data: { email: admEmail.trim(), password: admPass, full_name: admName.trim(), company_id: admCompany, role: admRole as "company_admin" | "agent" },
      });
      if (!r.ok) {
        setError(`Não foi possível criar o usuário: ${r.error ?? "erro desconhecido"}`);
        return;
      }
      setNotice("Usuário criado com sucesso.");
      setAdmEmail(""); setAdmPass(""); setAdmName("");
    } catch (e2) {
      setError(`Não foi possível criar o usuário: ${errText(e2)}`);
    }
  }

  const totalLeads = leads.length;
  const closed = leads.filter((l) => l.stage === "ganho");
  const totalValue = leads.reduce((s, l) => s + (l.value || 0), 0);
  const closedValue = closed.reduce((s, l) => s + (l.value || 0), 0);
  const conversionRate = totalLeads ? Math.round((closed.length / totalLeads) * 100) : 0;
  const avgTicket = totalLeads ? totalValue / totalLeads : 0;
  const topLeads = [...leads].sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 3);
  const firstName = tenant.fullName?.split(" ")[0] ?? tenant.email.split("@")[0];
  const stageColors: Record<string, string> = {
    novo: "bg-slate-400",
    contato: "bg-sky-500",
    qualificado: "bg-blue-600",
    reuniao: "bg-violet-500",
    proposta: "bg-amber-500",
    negociacao: "bg-orange-500",
    ganho: "bg-emerald-500",
  };
  const steps = [
    { done: totalLeads > 0, label: "Cadastre seu primeiro lead", tab: "funil" as AppTab },
    { done: convs.length > 0, label: "Receba a primeira conversa no WhatsApp", tab: "conversas" as AppTab },
    { done: campaigns.length > 0, label: "Crie sua primeira campanha", tab: "campanhas" as AppTab },
  ];
  const integStatus = (p: string) => integrations.find((i) => i.provider === p)?.status ?? "não conectado";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-blue-600 text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="font-bold leading-tight">Sennx Evolutia</p>
              <p className="text-xs text-slate-500">{tenant.companyName ?? "Sem empresa vinculada"} · {tenant.email}</p>
            </div>
            {tenant.planName && (
              <Badge className="hidden bg-emerald-100 text-emerald-800 hover:bg-emerald-100 sm:inline-flex">Plano {tenant.planName}</Badge>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Sair
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {!companyId && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            Sua conta ainda não está vinculada a uma empresa. Peça à equipe Sennx para vincular seu
            usuário a uma empresa — leads, conversas e campanhas ficam indisponíveis até lá.
          </p>
        )}
        {error && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
        )}
        {notice && (
          <p className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>
        )}

        <Tabs value={tab} onValueChange={(v) => setTab(v as AppTab)}>
          <TabsList className="flex h-auto flex-wrap justify-start">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="funil">Funil Kanban</TabsTrigger>
            <TabsTrigger value="conversas">Conversas</TabsTrigger>
            <TabsTrigger value="campanhas">Campanhas</TabsTrigger>
            <TabsTrigger value="agente">Agente IA</TabsTrigger>
            <TabsTrigger value="integracoes">Integrações</TabsTrigger>
            {tenant.isSuperAdmin && <TabsTrigger value="admin">Admin</TabsTrigger>}
          </TabsList>

          <TabsContent value="dashboard" className="mt-4 space-y-4">
            {/* Saudação + ações rápidas */}
            <div className="flex flex-col gap-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-blue-700 p-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold leading-tight sm:text-2xl">Olá, {firstName}!</h2>
                <p className="mt-1 text-sm text-emerald-50">
                  {totalLeads === 0
                    ? "Seu funil está pronto. Cadastre o primeiro lead e deixe a Eva trabalhar por você."
                    : `Você tem ${totalLeads} lead${totalLeads === 1 ? "" : "s"} no funil e ${closed.length} venda${closed.length === 1 ? "" : "s"} fechada${closed.length === 1 ? "" : "s"}.`}
                </p>
                {tenant.planName && (
                  <Badge className="mt-2 bg-white/20 text-white hover:bg-white/20">Plano {tenant.planName}</Badge>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <Button size="sm" className="bg-white text-emerald-700 hover:bg-emerald-50" onClick={() => setTab("funil")}>
                  <Plus className="h-4 w-4" /> Novo lead
                </Button>
                <Button size="sm" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={() => setTab("campanhas")}>
                  <Megaphone className="h-4 w-4" /> Nova campanha
                </Button>
                <Button size="sm" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={() => setTab("conversas")}>
                  <MessageCircle className="h-4 w-4" /> Conversas
                </Button>
                <Button size="sm" variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white" onClick={() => setTab("agente")}>
                  <Bot className="h-4 w-4" /> Configurar Eva
                </Button>
              </div>
            </div>

            {/* Cartões de resumo */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <Card className="border-t-4 border-t-sky-500 shadow-sm">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Total de leads</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-600"><Users className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-3xl font-extrabold">{totalLeads}</p>
                  <p className="mt-1 text-xs text-slate-500">{totalLeads === 0 ? "Nenhum lead ainda" : `${leads.filter((l) => l.stage === "novo").length} lead(s) novo(s)`}</p>
                </CardContent>
              </Card>
              <Card className="border-t-4 border-t-emerald-500 shadow-sm">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Vendas fechadas</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600"><CheckCircle2 className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-3xl font-extrabold text-emerald-600">{closed.length}</p>
                  <p className="mt-1 text-xs text-slate-500">Conversão de {conversionRate}% do funil</p>
                </CardContent>
              </Card>
              <Card className="border-t-4 border-t-blue-600 shadow-sm">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Valor total dos leads</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><TrendingUp className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{brl(totalValue)}</p>
                  <p className="mt-1 text-xs text-slate-500">Ticket médio: {brl(avgTicket)}</p>
                </CardContent>
              </Card>
              <Card className="border-t-4 border-t-amber-500 shadow-sm">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Valor fechado</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-600"><DollarSign className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-600 sm:text-3xl">{brl(closedValue)}</p>
                  <p className="mt-1 text-xs text-slate-500">{totalValue > 0 ? `${Math.round((closedValue / totalValue) * 100)}% do valor do funil` : "Nada fechado ainda"}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Leads por etapa — barras */}
              <Card className="shadow-sm lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <div>
                    <CardTitle>Leads por etapa</CardTitle>
                    <CardDescription>Onde cada lead está no funil, em tempo real.</CardDescription>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setTab("funil")}>Ver funil <ArrowRight className="h-4 w-4" /></Button>
                </CardHeader>
                <CardContent>
                  {totalLeads === 0 ? (
                    <div className="rounded-xl border border-dashed bg-slate-50 p-6 text-center">
                      <Target className="mx-auto h-8 w-8 text-emerald-600" />
                      <p className="mt-3 font-semibold">Nenhum lead ainda</p>
                      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
                        Cadastre o primeiro lead com nome, WhatsApp e valor — a Eva já começa a atender e qualificar.
                      </p>
                      <Button className="mt-4 bg-emerald-600 hover:bg-emerald-700" onClick={() => setTab("funil")}>
                        <Plus className="h-4 w-4" /> Cadastrar primeiro lead
                      </Button>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {STAGES.map((s) => {
                        const n = leads.filter((l) => l.stage === s.id).length;
                        const pct = Math.round((n / totalLeads) * 100);
                        const stageValue = leads.filter((l) => l.stage === s.id).reduce((sum, l) => sum + (l.value || 0), 0);
                        return (
                          <li key={s.id}>
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium">{s.label}</span>
                              <span className="text-slate-500">{n} lead{n === 1 ? "" : "s"} · {pct}% · {brl(stageValue)}</span>
                            </div>
                            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                              <div className={`h-full rounded-full ${stageColors[s.id] ?? "bg-slate-400"}`} style={{ width: `${pct}%` }} />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>

              {/* Próximos passos + leads quentes */}
              <div className="space-y-4">
                <Card className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Próximos passos</CardTitle>
                    <CardDescription>Para deixar o sistema vendendo.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {steps.map((st) => (
                        <li key={st.label}>
                          <button onClick={() => setTab(st.tab)} className="flex w-full items-center gap-2 rounded-lg border p-2.5 text-left text-sm hover:bg-slate-50">
                            {st.done ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <Clock className="h-5 w-5 shrink-0 text-slate-400" />}
                            <span className={st.done ? "text-slate-500 line-through" : "font-medium"}>{st.label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setTab("integracoes")}>
                      <Plug className="h-4 w-4" /> Conectar WhatsApp
                    </Button>
                  </CardContent>
                </Card>
                <Card className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Leads mais quentes</CardTitle>
                    <CardDescription>Maior pontuação da Eva (0–100).</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {topLeads.length === 0 ? (
                      <p className="text-sm text-slate-500">Sem leads para mostrar. Quando a Eva qualificar, os mais quentes aparecem aqui.</p>
                    ) : (
                      <ul className="space-y-2">
                        {topLeads.map((l) => (
                          <li key={l.id} className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm">
                            <div className="min-w-0">
                              <p className="truncate font-medium">{l.name}</p>
                              <p className="text-xs text-slate-500">{stageLabel(l.stage)} · {brl(l.value || 0)}</p>
                            </div>
                            <Badge variant={l.score >= 70 ? "default" : "outline"} className="shrink-0">Score {l.score}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="funil" className="mt-4">
            <Card className="mb-4">
              <CardHeader><CardTitle>Novo lead</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={createLead} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome *" required />
                  <Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Telefone / WhatsApp" />
                  <Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} type="email" placeholder="E-mail" />
                  <Input value={newValue} onChange={(e) => setNewValue(e.target.value)} type="number" min="0" step="0.01" placeholder="Valor (R$)" />
                  <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" disabled={!companyId}>Adicionar lead</Button>
                </form>
              </CardContent>
            </Card>
            {loading && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Carregando leads...</p>}
            {!loading && totalLeads === 0 && (
              <p className="rounded-lg border bg-white p-6 text-center text-sm text-slate-500">Nenhum lead ainda.</p>
            )}
            <div className="flex gap-3 overflow-x-auto pb-4">
              {STAGES.map((s) => (
                <div key={s.id} className="w-64 shrink-0 rounded-xl border bg-white p-3">
                  <p className="flex items-center justify-between text-sm font-semibold">
                    {s.label}
                    <Badge variant="secondary">{leads.filter((l) => l.stage === s.id).length}</Badge>
                  </p>
                  <div className="mt-3 space-y-2">
                    {leads.filter((l) => l.stage === s.id).map((l) => (
                      <div key={l.id} className="rounded-lg border bg-slate-50 p-3">
                        <p className="font-medium">{l.name}</p>
                        <p className="text-xs text-slate-500">{l.phone ?? "Sem telefone"}</p>
                        <p className="mt-1 text-xs">
                          <Badge variant={l.score >= 70 ? "default" : "outline"}>Score {l.score}</Badge>{" "}
                          <span className="font-semibold text-emerald-700">{brl(l.value || 0)}</span>
                        </p>
                        <Select value={l.stage} onValueChange={(v) => void moveLead(l.id, v)}>
                          <SelectTrigger className="mt-2 h-8 text-xs"><SelectValue placeholder="Mover para..." /></SelectTrigger>
                          <SelectContent>
                            {STAGES.map((st) => (
                              <SelectItem key={st.id} value={st.id}>{st.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="conversas" className="mt-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-1">
                <CardHeader><CardTitle>Conversas</CardTitle></CardHeader>
                <CardContent>
                  {convs.length === 0 ? (
                    <p className="text-sm text-slate-500">Nenhuma conversa ainda.</p>
                  ) : (
                    <ul className="space-y-2">
                      {convs.map((c) => (
                        <li key={c.id}>
                          <button
                            onClick={() => void openConversation(c)}
                            className={`w-full rounded-lg border p-3 text-left hover:bg-slate-50 ${openConv?.id === c.id ? "border-emerald-500 bg-emerald-50" : ""}`}
                          >
                            <p className="font-medium">{c.contact_name}</p>
                            <p className="text-xs text-slate-500">{c.phone ?? "Sem telefone"} · {fmtDate(c.last_message_at)}</p>
                            {c.eva_active && <Badge className="mt-1 bg-emerald-600">Eva ativa</Badge>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
              <Card className="lg:col-span-2">
                <CardHeader><CardTitle>{openConv ? `Conversa com ${openConv.contact_name}` : "Selecione uma conversa"}</CardTitle></CardHeader>
                <CardContent>
                  {!openConv ? (
                    <p className="text-sm text-slate-500">Escolha uma conversa na lista para ver as mensagens.</p>
                  ) : (
                    <>
                      <div className="max-h-96 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-3">
                        {chatMsgs.length === 0 ? (
                          <p className="text-sm text-slate-500">Nenhuma mensagem ainda nesta conversa.</p>
                        ) : (
                          chatMsgs.map((m) => (
                            <div key={m.id} className={`max-w-[85%] rounded-lg p-2 text-sm ${m.sender === "humano" ? "ml-auto bg-blue-100" : m.sender === "eva" || m.sender === "ia" ? "bg-emerald-100" : "bg-white border"}`}>
                              <p className="text-xs font-semibold text-slate-500">{m.sender === "humano" ? "Você" : m.sender === "eva" || m.sender === "ia" ? "Eva" : m.sender}</p>
                              <p>{m.body}</p>
                              <p className="text-[11px] text-slate-400">{fmtDate(m.created_at)}</p>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Digite sua resposta..." onKeyDown={(e) => { if (e.key === "Enter") void sendReply(); }} />
                        <Button onClick={() => void sendReply()} disabled={sending || !reply.trim()} className="bg-emerald-600 hover:bg-emerald-700">
                          <Send className="h-4 w-4" /> Enviar
                        </Button>
                      </div>
                      <Button variant="outline" className="mt-2" onClick={() => void askEvaNow()} disabled={sending}>
                        <Bot className="h-4 w-4" /> Pedir resposta da Eva
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="campanhas" className="mt-4">
            <Card className="mb-4">
              <CardHeader><CardTitle>Nova campanha</CardTitle><CardDescription>Use {"{nome}"} na mensagem para personalizar com o primeiro nome do lead.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={createCampaign} className="space-y-3">
                  <Input value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="Nome da campanha *" required />
                  <Textarea value={campMsg} onChange={(e) => setCampMsg(e.target.value)} placeholder="Mensagem — ex.: Olá {nome}! Temos uma oferta especial para você." required />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label>Canal</Label>
                      <Select value={campChannel} onValueChange={setCampChannel}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="whatsapp">WhatsApp</SelectItem>
                          <SelectItem value="ligacao">Ligação</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Etapa alvo (opcional)</Label>
                      <Select value={campStage || "todas"} onValueChange={(v) => setCampStage(v === "todas" ? "" : v)}>
                        <SelectTrigger><SelectValue placeholder="Todas as etapas" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todas">Todas as etapas</SelectItem>
                          {STAGES.map((s) => (
                            <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" disabled={!companyId}>Criar campanha</Button>
                </form>
              </CardContent>
            </Card>
            {campaigns.length === 0 ? (
              <p className="rounded-lg border bg-white p-6 text-center text-sm text-slate-500">Nenhuma campanha ainda.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {campaigns.map((c) => (
                  <Card key={c.id}>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between gap-2">
                        {c.name}
                        <Badge variant="outline">{c.status}</Badge>
                      </CardTitle>
                      <CardDescription>
                        {c.channel === "ligacao" ? "Ligação" : "WhatsApp"} · {c.target_stage ? stageLabel(c.target_stage) : "Todas as etapas"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-slate-600">{c.message}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        Total: {c.total} · Enviados: {c.sent} · Falhas: {c.failed}
                      </p>
                      <Button size="sm" className="mt-3 bg-blue-600 hover:bg-blue-700" onClick={() => void dispatch(c)}>
                        <Megaphone className="h-4 w-4" /> Disparar
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="agente" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Agente IA — {agentName}</CardTitle>
                <CardDescription>
                  Configure como a agente atende no WhatsApp: nome, tom de voz e o roteiro de vendas.
                  Ela só apresenta o preço cadastrado na oferta da empresa.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={saveAgent} className="space-y-4">
                  <div>
                    <Label htmlFor="agent-nome">Nome da agente</Label>
                    <Input id="agent-nome" value={agentName} onChange={(e) => setAgentName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="agent-tom">Tom de voz</Label>
                    <Input id="agent-tom" value={agentTone} onChange={(e) => setAgentTone(e.target.value)} placeholder="Ex.: simpática, direta e profissional" />
                  </div>
                  <div>
                    <Label htmlFor="agent-script">Roteiro de vendas</Label>
                    <Textarea id="agent-script" rows={8} value={agentScript} onChange={(e) => setAgentScript(e.target.value)} placeholder="Ex.: Cumprimente o lead, pergunte o que ele procura, apresente a oferta cadastrada, contorne objeções e feche a venda..." />
                  </div>
                  <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" disabled={!companyId}>Salvar configurações</Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="integracoes" className="mt-4">
            <Card className="mb-4">
              <CardHeader><CardTitle>Status das integrações</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {(["evolution", "meta", "twilio"] as const).map((p) => (
                    <li key={p} className="flex items-center justify-between gap-2">
                      <span className="font-medium">{p === "evolution" ? "WhatsApp — Evolution API" : p === "meta" ? "WhatsApp — Meta (oficial)" : "Ligações — Twilio"}</span>
                      <span className="flex items-center gap-2">
                        <Badge variant={integStatus(p) === "conectado" ? "default" : "outline"}>{integStatus(p)}</Badge>
                        {integStatus(p) !== "não conectado" && (
                          <Button size="sm" variant="outline" onClick={() => void disconnect(p)}>Desconectar</Button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-slate-500">
                  Por segurança, as credenciais salvas nunca são exibidas aqui — apenas o provedor e o status.
                </p>
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Phone className="h-5 w-5 text-emerald-600" /> Evolution API</CardTitle>
                  <CardDescription>Conecte o WhatsApp via QR code.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={connectEvo} className="space-y-3">
                    <Input value={evoUrl} onChange={(e) => setEvoUrl(e.target.value)} placeholder="URL da API Evolution *" required />
                    <Input value={evoKey} onChange={(e) => setEvoKey(e.target.value)} placeholder="Chave da API *" type="password" required />
                    <Input value={evoInstance} onChange={(e) => setEvoInstance(e.target.value)} placeholder="Nome da instância * (letras, números, - ou _)" required />
                    <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700">Conectar e gerar QR code</Button>
                  </form>
                  {evoQr && (
                    <div className="mt-4 text-center">
                      <img src={evoQr.startsWith("data:") ? evoQr : `data:image/png;base64,${evoQr}`} alt="QR code do WhatsApp" className="mx-auto max-w-[220px] rounded-lg border" />
                      <p className="mt-2 text-xs text-slate-500">Escaneie com o WhatsApp da empresa e depois clique em “Verificar status”.</p>
                    </div>
                  )}
                  <Button variant="outline" className="mt-3 w-full" onClick={() => void checkEvo()}>
                    <RefreshCw className="h-4 w-4" /> Verificar status
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-blue-600" /> Meta — WhatsApp oficial</CardTitle>
                  <CardDescription>Use a API oficial do WhatsApp Business.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveMeta} className="space-y-3">
                    <Input value={metaToken} onChange={(e) => setMetaToken(e.target.value)} placeholder="Token de acesso *" type="password" required />
                    <Input value={metaPhoneId} onChange={(e) => setMetaPhoneId(e.target.value)} placeholder="Phone Number ID *" required />
                    <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700">Salvar e validar Meta</Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Phone className="h-5 w-5 text-blue-600" /> Twilio — Ligações</CardTitle>
                  <CardDescription>Para campanhas de ligação.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveTwilio} className="space-y-3">
                    <Input value={twSid} onChange={(e) => setTwSid(e.target.value)} placeholder="Account SID (AC...) *" required />
                    <Input value={twToken} onChange={(e) => setTwToken(e.target.value)} placeholder="Auth Token *" type="password" required />
                    <Input value={twFrom} onChange={(e) => setTwFrom(e.target.value)} placeholder="Número de origem *" required />
                    <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700">Salvar e validar Twilio</Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {tenant.isSuperAdmin && (
            <TabsContent value="admin" className="mt-4">
              <Card className="mb-4">
                <CardHeader>
                  <CardTitle>Criar usuário de empresa</CardTitle>
                  <CardDescription>
                    Apenas a equipe Sennx pode criar usuários. O usuário passa a acessar somente a
                    empresa selecionada.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createUser} className="grid gap-3 sm:grid-cols-2">
                    <Input value={admName} onChange={(e) => setAdmName(e.target.value)} placeholder="Nome completo *" required />
                    <Input value={admEmail} onChange={(e) => setAdmEmail(e.target.value)} type="email" placeholder="E-mail *" required />
                    <Input value={admPass} onChange={(e) => setAdmPass(e.target.value)} type="password" placeholder="Senha *" required />
                    <Select value={admRole} onValueChange={setAdmRole}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="agent">Agente (vendedor)</SelectItem>
                        <SelectItem value="company_admin">Administrador da empresa</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={admCompany} onValueChange={setAdmCompany}>
                      <SelectTrigger><SelectValue placeholder="Selecione a empresa *" /></SelectTrigger>
                      <SelectContent>
                        {companies.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 sm:col-span-2" disabled={!admCompany}>
                      Criar usuário
                    </Button>
                  </form>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Empresas cadastradas</CardTitle></CardHeader>
                <CardContent>
                  {companies.length === 0 ? (
                    <p className="text-sm text-slate-500">Nenhuma empresa cadastrada.</p>
                  ) : (
                    <ul className="space-y-2 text-sm">
                      {companies.map((c) => (
                        <li key={c.id} className="flex items-center justify-between rounded-lg border p-3">
                          <span className="font-medium">{c.name}</span>
                          <Badge variant="outline">{c.status}</Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* RAIZ — alterna site / login / app (SSR-safe)                        */
/* ------------------------------------------------------------------ */

function Index() {
  // SSR: renderiza o site estático. Nada do Supabase é tocado aqui.
  const [mounted, setMounted] = useState(false);
  const [view, setView] = useState<View>("site");
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [envMissing, setEnvMissing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  async function loadTenant(): Promise<Tenant | null> {
    const { data: u, error: uErr } = await supabase.auth.getUser();
    const uid = u.user?.id;
    if (uErr) throw uErr;
    if (!uid) return null;
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("*, companies(*, plans(*))").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    const p = profile as unknown as {
      full_name?: string | null;
      company_id?: string | null;
      companies?: { name?: string; plans?: { name?: string } } | null;
    } | null;
    const r = ((roles ?? []) as { role: string }[]).map((x) => x.role);
    return {
      userId: uid,
      email: u.user?.email ?? "",
      fullName: p?.full_name ?? null,
      companyId: p?.company_id ?? null,
      companyName: p?.companies?.name ?? null,
      planName: p?.companies?.plans?.name ?? null,
      isSuperAdmin: r.includes("super_admin"),
      isCompanyAdmin: r.includes("company_admin") || r.includes("super_admin"),
    };
  }

  // Só no cliente, após montar: verifica se já há sessão ativa.
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    (async () => {
      setChecking(true);
      try {
        const t = await loadTenant();
        if (!cancelled && t) {
          setTenant(t);
          setView("app");
        }
      } catch (e) {
        if (cancelled) return;
        const msg = errText(e);
        if (/Missing Supabase environment variable/i.test(msg)) {
          setEnvMissing(true);
        } else if (!/Sem sessão|no session|Auth session missing/i.test(msg)) {
          setAuthError(msg);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  async function handleLoggedIn() {
    setAuthError(null);
    try {
      const t = await loadTenant();
      if (t) {
        setTenant(t);
        setView("app");
      } else {
        setView("login");
        setAuthError("Login feito, mas não foi possível carregar seu perfil. Tente novamente.");
      }
    } catch (e) {
      setAuthError(`Não foi possível carregar seu perfil: ${errText(e)}`);
      setView("login");
    }
  }

  async function handleLogout() {
    try {
      await supabase.auth.signOut();
    } catch {
      // Sair localmente mesmo se o servidor falhar.
    }
    setTenant(null);
    setView("site");
  }

  if (view === "app" && tenant) {
    return <AppView tenant={tenant} onLogout={() => void handleLogout()} />;
  }

  if (view === "login") {
    return (
      <LoginView
        envMissing={envMissing}
        onBack={() => setView("site")}
        onLoggedIn={() => void handleLoggedIn()}
      />
    );
  }

  return (
    <>
      {checking && (
        <p className="bg-emerald-700 px-4 py-1 text-center text-xs text-white">
          Verificando sua sessão...
        </p>
      )}
      {authError && (
        <p className="bg-red-50 px-4 py-2 text-center text-sm text-red-700">{authError}</p>
      )}
      <SiteView onLogin={() => setView("login")} />
    </>
  );
}
