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
  HelpCircle,
  X,
  Lightbulb,
  PhoneCall,
  BotMessageSquare,
  ExternalLink,
  Car,
  LayoutDashboard,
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
import { createCompanyUser, createClientCompany, listClientCompanies, markInvoicePaid, setCompanyStatus, type CompanyStatusOption } from "@/lib/admin.functions";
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
const WHATSAPP_OFFER_LINK = `${WHATSAPP_LINK}?text=${encodeURIComponent("Olá! Quero a Sennx Evolutia por R$ 1.997. Pode me passar os próximos passos?")}`;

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
  companyStatus: string | null;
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
  project?: string | null;
  responsible?: string | null;
  contact?: string | null;
  monthly_cents?: number | null;
  latest_invoice?: { id: string; amount_cents: number; due_date: string; reference_month: string; status: string } | null;
  users?: { id: string; name: string | null; email: string | null; role: string }[];
}

const PROJECT_LABELS: Record<string, string> = {
  mobilidade: "Sennx Mobilidade",
  "sennx-crm": "Sennx CRM",
  "sennx-sdr-ia": "Sennx SDR IA",
};

/* Registros antigos dos projetos CRM e SDR exibem o nome novo. */
function projectLabel(p: string): string {
  if (PROJECT_LABELS[p]) return PROJECT_LABELS[p];
  if (p.includes("crm")) return "Sennx CRM";
  if (p.includes("sdr")) return "Sennx SDR IA";
  return p;
}

const PROJECT_URLS: Record<string, string> = {
  mobilidade: "https://sennx-mobilidade.vercel.app",
  "sennx-crm": "https://sennx-crm.vercel.app",
  "sennx-sdr-ia": "https://sennx-sdr-ia.vercel.app",
};

function projectUrl(p: string | null | undefined): string | null {
  if (!p) return null;
  if (PROJECT_URLS[p]) return PROJECT_URLS[p];
  if (p.includes("crm")) return PROJECT_URLS["sennx-crm"] ?? null;
  if (p.includes("sdr")) return PROJECT_URLS["sennx-sdr-ia"] ?? null;
  return null;
}

function companyStatusLabel(s: string): string {
  if (s === "bloqueada") return "Bloqueado";
  if (s === "cancelada") return "Cancelado";
  if (s === "trial") return "Teste grátis";
  if (s === "ativa" || s === "active") return "Ativado";
  return s;
}

/* Valor do seletor Ativado/Cancelado/Bloqueado a partir do status gravado. */
function companyStatusOption(s: string): CompanyStatusOption {
  if (s === "bloqueada") return "bloqueado";
  if (s === "cancelada") return "cancelado";
  return "ativado";
}

function userRoleLabel(r: string): string {
  if (r === "super_admin") return "Equipe Sennx";
  if (r === "company_admin") return "Admin da empresa";
  return "Agente";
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
    // Sem backend público de leads: o pedido vai de verdade pelo WhatsApp,
    // já preenchido, em vez de só mostrar "recebido" e perder os dados.
    const text = [
      "Olá! Quero uma demonstração da Sennx Evolutia.",
      `Nome: ${demoName.trim()}`,
      `WhatsApp: ${demoPhone.trim()}`,
      demoCompany.trim() ? `Empresa: ${demoCompany.trim()}` : null,
      demoMsg.trim() ? `Mensagem: ${demoMsg.trim()}` : null,
    ].filter(Boolean).join("\n");
    window.open(`${WHATSAPP_LINK}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    setDemoSent(true);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/70 via-white to-blue-50/60 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 shadow-[0_8px_30px_-20px_rgba(8,80,90,0.5)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 via-cyan-600 to-blue-700 text-white shadow-lg shadow-teal-600/30 ring-1 ring-white/40">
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
          <Button onClick={onLogin} className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110">
            Entrar no sistema
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-600 via-cyan-700 to-blue-800 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <Badge className="bg-white/20 text-white hover:bg-white/20">CRM e SDR com IA</Badge>
          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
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
            <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/25 backdrop-blur transition hover:bg-white/15">
              <p className="text-2xl font-bold">24h</p>
              <p className="text-xs text-emerald-100">atendimento por dia</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/25 backdrop-blur transition hover:bg-white/15">
              <p className="text-2xl font-bold">0–100</p>
              <p className="text-xs text-emerald-100">pontuação do lead</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/25 backdrop-blur transition hover:bg-white/15">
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
      <section id="crm" className="bg-gradient-to-b from-white via-teal-50/60 to-blue-50/60">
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
      <section id="oferta" className="relative overflow-hidden bg-gradient-to-br from-blue-800 via-cyan-700 to-teal-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <h2 className="text-3xl font-bold">Oferta única — sem mensalidade</h2>
          <p className="mx-auto mt-2 max-w-xl text-blue-100">
            O sistema é desenvolvido e personalizado para a sua empresa, do seu jeito.
          </p>
          <div className="mx-auto mt-8 max-w-md rounded-[2rem] bg-white p-8 text-slate-900 shadow-2xl ring-1 ring-white/60 transition-transform duration-300 hover:-translate-y-1">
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
            <a href={WHATSAPP_OFFER_LINK} target="_blank" rel="noreferrer" className="mt-6 block">
              <Button size="lg" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110">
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
                <p className="mt-3 font-semibold">Quase lá, {demoName.split(" ")[0]}!</p>
                <p className="mt-1 text-sm text-slate-600">
                  Abrimos o WhatsApp com seu pedido já preenchido — é só apertar “enviar” por lá
                  para a equipe Sennx Evolutia receber. Se a janela não abriu, use o botão abaixo.
                </p>
                <a href={WHATSAPP_LINK} target="_blank" rel="noreferrer" className="mt-4 inline-block">
                  <Button className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110">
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
              <Button type="submit" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110">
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

/* Link de recuperação de senha chega com type=recovery no hash; o Supabase
   cria a sessão a partir dele, então mostramos "definir nova senha". */
const HASH_INICIAL = typeof window !== "undefined" ? window.location.hash : "";
const VEIO_DE_RECUPERACAO = HASH_INICIAL.includes("type=recovery");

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
  const [confirmacao, setConfirmacao] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [recuperandoSenha, setRecuperandoSenha] = useState(VEIO_DE_RECUPERACAO);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    !VEIO_DE_RECUPERACAO && HASH_INICIAL.includes("error")
      ? 'O link usado expirou ou já foi utilizado. Peça um novo em "Esqueci minha senha".'
      : null,
  );
  const [info, setInfo] = useState<string | null>(null);

  async function esqueciSenha() {
    const alvo = email.trim().toLowerCase();
    if (!alvo) {
      setError('Digite o seu e-mail acima e clique em "Esqueci minha senha".');
      return;
    }
    setLoading(true); setError(null); setInfo(null);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(alvo, {
        redirectTo: `${window.location.origin}${window.location.pathname}`,
      });
      if (err) throw err;
      setInfo("Se este e-mail tiver conta, enviamos um link para definir uma nova senha. Confira a caixa de entrada (e o spam).");
    } catch (e2) {
      const msg = errText(e2);
      setError(/rate|too many/i.test(msg)
        ? "Muitas tentativas. Aguarde alguns minutos e tente novamente."
        : `Não foi possível enviar o link: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  async function salvarNovaSenha(e: FormEvent) {
    e.preventDefault();
    setError(null); setInfo(null);
    if (password.length < 8) { setError("A nova senha precisa de pelo menos 8 caracteres."); return; }
    if (password !== confirmacao) { setError("As senhas não conferem."); return; }
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      setRecuperandoSenha(false);
      onLoggedIn();
    } catch (e2) {
      setError(`Não foi possível salvar a nova senha: ${errText(e2)}`);
    } finally {
      setLoading(false);
    }
  }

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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-teal-600 via-cyan-700 to-blue-800 px-4 py-10">
      <Card className="w-full max-w-md animate-rise rounded-[2rem] p-2 shadow-2xl">
        <CardHeader className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-teal-400 via-cyan-600 to-blue-700 text-white shadow-xl shadow-teal-600/30 ring-4 ring-teal-100">
            <Sparkles className="h-6 w-6" />
          </span>
          <CardTitle className="mt-3 text-2xl">Sennx Evolutia</CardTitle>
          <CardDescription>
            {recuperandoSenha
              ? "Você chegou pelo link de recuperação. Defina a nova senha da sua conta Sennx."
              : isSignUp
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
            <form onSubmit={recuperandoSenha ? salvarNovaSenha : submit} className="space-y-4">
              {!recuperandoSenha && (
                <div>
                  <Label htmlFor="login-email">E-mail</Label>
                  <Input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@empresa.com" />
                </div>
              )}
              <div>
                <Label htmlFor="login-senha">{recuperandoSenha ? "Nova senha" : "Senha"}</Label>
                <Input id="login-senha" type="password" autoComplete={isSignUp || recuperandoSenha ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Sua senha" />
              </div>
              {recuperandoSenha && (
                <div>
                  <Label htmlFor="login-confirmar-senha">Confirmar nova senha</Label>
                  <Input id="login-confirmar-senha" type="password" autoComplete="new-password" value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} placeholder="Repita a nova senha" />
                </div>
              )}
              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
              )}
              {info && (
                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{info}</p>
              )}
              <Button type="submit" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {recuperandoSenha ? "Salvar nova senha e entrar" : isSignUp ? "Criar conta" : "Entrar no sistema"}
              </Button>
              {!recuperandoSenha && (
                <button type="button" className="w-full py-1 text-sm font-medium text-emerald-700 hover:underline disabled:opacity-60" disabled={loading} onClick={() => void esqueciSenha()}>
                  Esqueci minha senha
                </button>
              )}
              <div className="flex items-center justify-between text-sm">
                {!recuperandoSenha && (
                  <button type="button" className="text-emerald-700 hover:underline" onClick={() => { setIsSignUp(!isSignUp); setError(null); setInfo(null); }}>
                    {isSignUp ? "Já tenho conta — entrar" : "Primeiro acesso — criar conta"}
                  </button>
                )}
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

/* Cabeçalho padrão de cada aba: o que é, para que serve e o próximo passo. */
function TabHeader({ icon: Icon, title, desc, action }: { icon: typeof Users; title: string; desc: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white/90 p-5 shadow-[0_14px_40px_-22px_rgba(8,80,90,0.45)] backdrop-blur sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 via-cyan-600 to-blue-700 text-white shadow-lg shadow-teal-600/30">
          <Icon className="h-6 w-6" />
        </span>
        <div>
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-slate-600">{desc}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

/* Estado vazio que ensina o próximo passo em vez de só dizer que está vazio. */
function EmptyState({ icon: Icon, title, desc, action }: { icon: typeof Users; title: string; desc: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-teal-200 bg-gradient-to-b from-white to-teal-50/60 p-8 text-center shadow-sm">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 to-blue-100 text-teal-700 ring-1 ring-teal-200/70">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{desc}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

function AppView({ tenant, onLogout }: { tenant: Tenant; onLogout: () => void }) {
  const [tab, setTab] = useState<AppTab>("dashboard");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);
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
  const [busy, setBusy] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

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
  const [coName, setCoName] = useState("");
  const [coResponsible, setCoResponsible] = useState("");
  const [coContact, setCoContact] = useState("");
  const [coProject, setCoProject] = useState("mobilidade");
  const [coMonthly, setCoMonthly] = useState("197,00");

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
      const data = await listClientCompanies();
      setCompanies((data ?? []) as CompanyRow[]);
    } catch (e) {
      setError(`Não foi possível listar as empresas: ${errText(e)}`);
    }
  }

  async function createCompany(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const monthly = Math.round((Number(coMonthly.replace(",", ".")) || 0) * 100);
      const r = await createClientCompany({
        data: {
          name: coName.trim(),
          responsible: coResponsible.trim(),
          contact: coContact.trim(),
          project: coProject as "mobilidade" | "sennx-crm" | "sennx-sdr-ia",
          monthly_cents: monthly,
        },
      });
      if (!r.ok) {
        setError(`Não foi possível criar a empresa: ${r.error ?? "erro desconhecido"}`);
        return;
      }
      setNotice(`Empresa ${coName.trim()} criada e vinculada ao projeto ${PROJECT_LABELS[coProject]}. Agora crie o usuário de acesso dela abaixo.`);
      if (r.company) setAdmCompany(r.company.id);
      setCoName(""); setCoResponsible(""); setCoContact(""); setCoMonthly("");
      await loadCompanies();
    } catch (e2) {
      setError(`Não foi possível criar a empresa: ${errText(e2)}`);
    }
  }

  async function markPaid(invoiceId: string) {
    setError(null);
    try {
      const r = await markInvoicePaid({ data: { invoice_id: invoiceId } });
      if (!r.ok) {
        setError(`Não foi possível marcar como paga: ${r.error ?? "erro desconhecido"}`);
        return;
      }
      setNotice("Fatura marcada como paga, empresa reativada e próxima fatura mensal gerada.");
      await loadCompanies();
    } catch (e2) {
      setError(`Não foi possível marcar como paga: ${errText(e2)}`);
    }
  }

  async function changeCompanyStatus(company: CompanyRow, status: CompanyStatusOption) {
    if (companyStatusOption(company.status) === status) return;
    const label = status === "ativado" ? "Ativado" : status === "cancelado" ? "Cancelado" : "Bloqueado";
    const effect = status === "ativado"
      ? "Os usuários dela voltam a acessar os sistemas Sennx."
      : "Os usuários dela perdem o acesso aos sistemas Sennx até você ativar de novo.";
    if (!window.confirm(`Mudar a empresa “${company.name}” para ${label}? ${effect}`)) return;
    setError(null);
    setStatusBusyId(company.id);
    try {
      const r = await setCompanyStatus({ data: { company_id: company.id, status } });
      if (!r.ok) {
        setError(`Não foi possível mudar o status: ${r.error ?? "erro desconhecido"}`);
        return;
      }
      setNotice(`Empresa ${company.name}: ${label}. ${effect}`);
      await loadCompanies();
    } catch (e2) {
      setError(`Não foi possível mudar o status: ${errText(e2)}`);
    } finally {
      setStatusBusyId(null);
    }
  }

  useEffect(() => {
    setNotice(null);
    if (tab === "dashboard") {
      void loadLeads();
      void loadConversations();
      void loadCampaigns();
      void loadIntegrations();
    }
    if (tab === "funil") void loadLeads();
    if (tab === "conversas") { void loadConversations(); void loadIntegrations(); }
    if (tab === "campanhas") { void loadCampaigns(); void loadLeads(); void loadIntegrations(); }
    if (tab === "agente") { void loadAgent(); void loadConversations(); void loadIntegrations(); }
    if (tab === "integracoes") void loadIntegrations();
    if (tab === "admin") void loadCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  async function createLead(e: FormEvent) {
    e.preventDefault();
    if (!companyId) { setError("Sua conta ainda não está vinculada a uma empresa — peça à equipe Sennx para vincular você."); return; }
    if (!newName.trim()) { setError("Informe o nome do lead."); return; }
    setError(null);
    setBusy("lead");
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
    } finally {
      setBusy(null);
    }
  }

  async function moveLead(leadId: string, stage: string) {
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || lead.stage === stage) return;
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("leads")
        .update({ stage, updated_at: new Date().toISOString() })
        .eq("id", leadId)
        .select("id, stage");
      if (err) throw err;
      if (!data || data.length === 0) throw new Error("o banco não confirmou a mudança (sem permissão para este lead?)");
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage } : l)));
      setNotice(`${lead.name} movido para “${stageLabel(stage)}”.`);
    } catch (e) {
      setError(`Não foi possível mover o lead: ${errText(e)}`);
      await loadLeads();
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
      const r = await sendHumanMessage({ data: { conversationId: openConv.id, body: reply.trim() } });
      setReply("");
      setNotice(r.delivered
        ? "Mensagem enviada no WhatsApp."
        : "Mensagem registrada na conversa, mas NÃO entregue: nenhum WhatsApp conectado (Evolution/Meta) nesta empresa. Conecte na aba Integrações.");
      await openConversation(openConv);
    } catch (e) {
      setError(`Não foi possível enviar a mensagem: ${errText(e)}`);
    } finally {
      setSending(false);
    }
  }

  async function toggleEva(c: Conversation) {
    setError(null);
    try {
      const next = !c.eva_active;
      const { data, error: err } = await supabase
        .from("conversations")
        .update({ eva_active: next })
        .eq("id", c.id)
        .select("id, eva_active");
      if (err) throw err;
      if (!data || data.length === 0) throw new Error("o banco não confirmou a mudança");
      setConvs((prev) => prev.map((x) => (x.id === c.id ? { ...x, eva_active: next } : x)));
      setOpenConv((prev) => (prev && prev.id === c.id ? { ...prev, eva_active: next } : prev));
      setNotice(next ? "Eva reativada nesta conversa." : "Eva pausada nesta conversa — só você responde.");
    } catch (e) {
      setError(`Não foi possível ${c.eva_active ? "pausar" : "reativar"} a Eva: ${errText(e)}`);
    }
  }

  async function askEvaNow() {
    if (!openConv) return;
    setSending(true);
    setError(null);
    try {
      const r = await askEva({ data: { conversationId: openConv.id } });
      setNotice(r.delivered
        ? "Eva respondeu e a mensagem foi entregue no WhatsApp."
        : "Eva respondeu e a resposta ficou registrada, mas não foi entregue: nenhum WhatsApp conectado nesta empresa.");
      await openConversation(openConv);
    } catch (e) {
      setError(`A Eva não conseguiu responder agora: ${errText(e)}`);
    } finally {
      setSending(false);
    }
  }

  async function createCampaign(e: FormEvent) {
    e.preventDefault();
    if (!companyId) { setError("Sua conta ainda não está vinculada a uma empresa — peça à equipe Sennx para vincular você."); return; }
    if (!campName.trim() || !campMsg.trim()) { setError("Informe o nome e a mensagem da campanha."); return; }
    setError(null);
    setBusy("campanha");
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
    } finally {
      setBusy(null);
    }
  }

  async function dispatch(c: Campaign) {
    if (dispatchingId) return;
    const alvo = c.target_stage ? `leads em “${stageLabel(c.target_stage)}”` : "todos os leads com telefone";
    const canal = c.channel === "ligacao" ? "ligação (Twilio)" : "WhatsApp";
    if (!window.confirm(`Disparar a campanha “${c.name}” agora por ${canal} para ${alvo}?\n\nIsso envia de verdade para os clientes.${c.status === "enviada" ? "\n\nAtenção: esta campanha já foi disparada antes — disparar de novo reenvia para todo mundo." : ""}`)) return;
    setError(null);
    setNotice(null);
    setDispatchingId(c.id);
    try {
      const r = await dispatchCampaign({ data: { campaignId: c.id } });
      if (r.total === 0) setNotice("Nada foi enviado: nenhum lead com telefone no público desta campanha. Cadastre leads com WhatsApp no Funil.");
      else if (r.noProvider) setNotice(`Nada foi enviado: nenhuma integração de ${canal} conectada nesta empresa. Conecte na aba Integrações e dispare de novo.`);
      else setNotice(`Disparo concluído: ${r.sent} enviado(s) de ${r.total} lead(s)${r.failed ? `, ${r.failed} falha(s)` : ""}.`);
      await loadCampaigns();
    } catch (e) {
      setError(`Não foi possível disparar a campanha: ${errText(e)}`);
    } finally {
      setDispatchingId(null);
    }
  }

  async function saveAgent(e: FormEvent) {
    e.preventDefault();
    if (!companyId) { setError("Sua conta ainda não está vinculada a uma empresa — peça à equipe Sennx para vincular você."); return; }
    setError(null);
    setBusy("agente");
    try {
      const { data, error: err } = await supabase.from("agent_settings").upsert({
        company_id: companyId,
        name: agentName.trim() || "Eva",
        tone: agentTone,
        script: agentScript,
        updated_at: new Date().toISOString(),
      }, { onConflict: "company_id" }).select("company_id");
      if (err) throw err;
      if (!data || data.length === 0) throw new Error("o banco não confirmou o salvamento");
      setAgentLoaded(true);
      setNotice("Configurações da agente salvas.");
    } catch (e2) {
      setError(`Não foi possível salvar a agente: ${errText(e2)}`);
    } finally {
      setBusy(null);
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
      if (r.state === "erro") setError(`Não foi possível verificar o Evolution: ${"error" in r && r.error ? r.error : "erro desconhecido"}`);
      else setNotice(`Status do WhatsApp (Evolution): ${r.state}`);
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
    if (!window.confirm(`Desconectar a integração ${provider}? A Eva para de atender por esse canal até conectar de novo.`)) return;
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
  const evoConnected = integStatus("evolution") === "conectado";
  const metaConnected = integStatus("meta") === "conectado";
  const whatsConnected = evoConnected || metaConnected;

  // Assistente de ajuda (Eva) — respostas guiadas com os dados reais do sistema.
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantAnswer, setAssistantAnswer] = useState<string | null>(null);
  const assistantSuggestions = (): string[] => {
    const out: string[] = [];
    if (!companyId) out.push("Sua conta ainda não está vinculada a uma empresa — peça à equipe Sennx para vincular você.");
    if (totalLeads === 0) out.push("1º passo: cadastre seu primeiro lead na aba Funil Kanban (nome + WhatsApp + valor).");
    if (!whatsConnected) out.push("Conecte o WhatsApp na aba Integrações (QR code do Evolution ou API oficial da Meta) para a Eva atender.");
    if (totalLeads > 0 && campaigns.length === 0) out.push(`Você já tem ${totalLeads} lead(s). Crie sua primeira campanha na aba Campanhas para falar com eles em massa.`);
    if (closed.length > 0) out.push(`Parabéns: ${closed.length} venda(s) fechada(s) (${brl(closedValue)}). Os leads mais quentes estão no Dashboard.`);
    if (out.length === 0) out.push("Tudo no caminho certo: leads no funil, WhatsApp conectado e campanhas ativas. Continue movendo os leads de etapa.");
    return out;
  };
  function assistantReply(topic: string): string {
    const tabHelp: Record<AppTab, string> = {
      dashboard: "O Dashboard é o resumo: quantos leads, quantas vendas fechadas e quanto em dinheiro. Use os botões rápidos para cadastrar lead, criar campanha ou ir para as conversas.",
      funil: "O Funil Kanban mostra cada lead na sua etapa (Novo → Fechado). Para mover um lead, use o seletor no cartão dele. Cadastre um lead novo no formulário no topo da aba.",
      conversas: "Aqui chegam as conversas do WhatsApp. Clique numa conversa para ler e responder. A Eva responde sozinha quando está ativa; use o botão “Pedir resposta da Eva” quando quiser que ela responda agora.",
      campanhas: "Campanhas enviam a mesma mensagem para vários leads de uma etapa. Use {nome} na mensagem para personalizar. Crie como rascunho e clique em “Disparar” quando estiver pronta.",
      agente: "Aqui você ensina a Eva como vender: o nome dela, o tom de voz e o roteiro. Ela só apresenta o preço que você cadastrou — sem preço cadastrado, ela não inventa valor e chama o responsável.",
      integracoes: "Integrações ligam o WhatsApp (Evolution por QR code ou Meta oficial) e as ligações (Twilio). Sem o WhatsApp conectado, a Eva não consegue atender — as credenciais nunca são mostradas aqui por segurança.",
      admin: "A aba Admin é só para a equipe Sennx: criar usuários de empresa e ver as empresas cadastradas.",
    };
    if (topic === "tela") return tabHelp[tab];
    if (topic === "proximo") return assistantSuggestions().join(" ");
    if (topic === "lead") return "Para criar um lead: vá na aba Funil Kanban, preencha Nome (obrigatório), WhatsApp, e-mail e valor, e clique em “Adicionar lead”. Ele entra na etapa “Novo lead” e a Eva já pode qualificar quando o WhatsApp estiver conectado.";
    if (topic === "campanha") return "Para criar uma campanha: vá na aba Campanhas, dê um nome, escreva a mensagem usando {nome} para personalizar, escolha o canal (WhatsApp ou Ligação) e a etapa alvo. Depois clique em “Disparar”.";
    if (topic === "whatsapp") return whatsConnected
      ? "Seu WhatsApp já está conectado — a Eva pode atender. Se alguma conversa não chegar, verifique o status na aba Integrações."
      : "Para conectar o WhatsApp: vá na aba Integrações. Opção 1 (mais fácil): Evolution API — informe URL, chave e instância, clique em “Conectar e gerar QR code” e escaneie com o WhatsApp da empresa. Opção 2: API oficial da Meta, com token e Phone Number ID.";
    return "Posso explicar esta tela, mostrar o próximo passo, ou guiar você para criar um lead, uma campanha ou conectar o WhatsApp. Escolha uma opção abaixo.";
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/80 via-slate-50 to-blue-50/70 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 shadow-[0_8px_30px_-22px_rgba(8,80,90,0.55)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 via-cyan-600 to-blue-700 text-white shadow-lg shadow-teal-600/30 ring-1 ring-white/40">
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

      <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
        {!companyId && (
          <p className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 shadow-sm">
            Sua conta ainda não está vinculada a uma empresa. Peça à equipe Sennx para vincular seu
            usuário a uma empresa — leads, conversas e campanhas ficam indisponíveis até lá.
          </p>
        )}
        {error && (
          <p className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm">{error}</p>
        )}
        {notice && (
          <p className="mb-4 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800 shadow-sm">{notice}</p>
        )}

        <Tabs value={tab} onValueChange={(v) => setTab(v as AppTab)}>
          <TabsList className="flex h-auto w-full flex-wrap justify-start sm:w-auto">
            <TabsTrigger value="dashboard"><LayoutDashboard /> Dashboard</TabsTrigger>
            <TabsTrigger value="funil"><KanbanSquare /> Funil Kanban</TabsTrigger>
            <TabsTrigger value="conversas"><MessageCircle /> Conversas</TabsTrigger>
            <TabsTrigger value="campanhas"><Megaphone /> Campanhas</TabsTrigger>
            <TabsTrigger value="agente"><Bot /> Agente IA</TabsTrigger>
            <TabsTrigger value="integracoes"><Plug /> Integrações</TabsTrigger>
            {tenant.isSuperAdmin && <TabsTrigger value="admin"><ShieldCheck /> Admin</TabsTrigger>}
          </TabsList>

          <TabsContent value="dashboard" className="mt-4 space-y-4">
            {/* Saudação + ações rápidas */}
            <div className="relative flex flex-col gap-4 overflow-hidden rounded-[2rem] bg-gradient-to-r from-teal-600 via-cyan-700 to-blue-800 p-6 text-white shadow-xl shadow-teal-700/25 sm:flex-row sm:items-center sm:justify-between sm:p-7">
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
              <Card className="border-t-4 border-t-sky-500 hover:-translate-y-0.5">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Total de leads</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-sky-600"><Users className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-3xl font-extrabold">{totalLeads}</p>
                  <p className="mt-1 text-xs text-slate-500">{totalLeads === 0 ? "Nenhum lead ainda" : `${leads.filter((l) => l.stage === "novo").length} lead(s) novo(s)`}</p>
                </CardContent>
              </Card>
              <Card className="border-t-4 border-t-teal-500 hover:-translate-y-0.5">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Vendas fechadas</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600"><CheckCircle2 className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-3xl font-extrabold text-emerald-600">{closed.length}</p>
                  <p className="mt-1 text-xs text-slate-500">Conversão de {conversionRate}% do funil</p>
                </CardContent>
              </Card>
              <Card className="border-t-4 border-t-blue-600 hover:-translate-y-0.5">
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-slate-500">Valor total dos leads</p>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600"><TrendingUp className="h-5 w-5" /></span>
                  </div>
                  <p className="mt-1 text-2xl font-extrabold sm:text-3xl">{brl(totalValue)}</p>
                  <p className="mt-1 text-xs text-slate-500">Ticket médio: {brl(avgTicket)}</p>
                </CardContent>
              </Card>
              <Card className="border-t-4 border-t-amber-500 hover:-translate-y-0.5">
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
                      <Button className="mt-4 bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" onClick={() => setTab("funil")}>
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
            <TabHeader
              icon={KanbanSquare}
              title="Funil Kanban"
              desc="Cada lead em uma etapa, do primeiro contato ao fechamento. Arraste o cartão do lead para outra coluna — ou use o seletor no cartão. O valor e a pontuação andam junto."
              action={<Button className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" onClick={() => document.getElementById("novo-lead-nome")?.focus()}><Plus className="h-4 w-4" /> Novo lead</Button>}
            />
            <div className="mb-4 flex flex-wrap gap-2 text-sm">
              <Badge variant="outline" className="bg-white px-3 py-1.5">{totalLeads} lead(s) no funil</Badge>
              <Badge variant="outline" className="bg-white px-3 py-1.5">Valor total: {brl(totalValue)}</Badge>
              <Badge variant="outline" className="bg-white px-3 py-1.5">{closed.length} fechado(s) · {brl(closedValue)}</Badge>
            </div>
            <Card className="mb-4 shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="text-base">Cadastrar novo lead</CardTitle><CardDescription>Preencha o nome e o WhatsApp — o resto é opcional. O lead entra na etapa “Novo lead”.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={createLead} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div><Label htmlFor="novo-lead-nome">Nome *</Label><Input id="novo-lead-nome" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome do lead" required /></div>
                  <div><Label>WhatsApp</Label><Input value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="(00) 00000-0000" /></div>
                  <div><Label>E-mail</Label><Input value={newEmail} onChange={(e) => setNewEmail(e.target.value)} type="email" placeholder="lead@email.com" /></div>
                  <div><Label>Valor (R$)</Label><Input value={newValue} onChange={(e) => setNewValue(e.target.value)} type="number" min="0" step="0.01" placeholder="0,00" /></div>
                  <div className="flex items-end"><Button type="submit" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" disabled={!companyId || busy === "lead"}>{busy === "lead" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Adicionar lead</Button></div>
                </form>
              </CardContent>
            </Card>
            {loading && <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Carregando leads...</p>}
            {!loading && totalLeads === 0 && (
              <EmptyState
                icon={Users}
                title="Seu funil está vazio — vamos começar?"
                desc="Cadastre o primeiro lead no formulário acima: nome e WhatsApp bastam. Depois conecte o WhatsApp na aba Integrações para a Eva atender e qualificar."
                action={<Button className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" onClick={() => setTab("integracoes")}><Plug className="h-4 w-4" /> Conectar WhatsApp</Button>}
              />
            )}
            <div className="flex gap-3 overflow-x-auto pb-4">
              {STAGES.map((s) => {
                const stageLeads = leads.filter((l) => l.stage === s.id);
                const stageValue = stageLeads.reduce((sum, l) => sum + (l.value || 0), 0);
                return (
                <div key={s.id} className="w-72 shrink-0 rounded-3xl border border-slate-200/80 bg-white/85 p-3.5 shadow-[0_12px_35px_-22px_rgba(8,80,90,0.45)] backdrop-blur"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (id) void moveLead(id, s.id); }}>
                  <p className="flex items-center justify-between text-sm font-semibold">
                    <span className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${stageColors[s.id] ?? "bg-slate-400"}`} />{s.label}</span>
                    <Badge variant="secondary">{stageLeads.length}</Badge>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{brl(stageValue)} nesta etapa</p>
                  <div className="mt-3 space-y-2">
                    {stageLeads.length === 0 && <p className="rounded-lg border border-dashed bg-slate-50 p-3 text-center text-xs text-slate-400">Nenhum lead aqui ainda</p>}
                    {stageLeads.map((l) => (
                      <div key={l.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)} title="Arraste para outra etapa ou use o seletor abaixo" className="cursor-grab rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50 p-3.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md active:cursor-grabbing">
                        <p className="font-medium">{l.name}</p>
                        <p className="text-xs text-slate-500">{l.phone ?? "Sem telefone"}</p>
                        {l.email && <p className="truncate text-xs text-slate-500">{l.email}</p>}
                        <p className="mt-1 text-xs">
                          <Badge variant={l.score >= 70 ? "default" : "outline"}>Score {l.score}</Badge>{" "}
                          <span className="font-semibold text-emerald-700">{brl(l.value || 0)}</span>
                        </p>
                        <Label className="mt-2 text-[11px] text-slate-500">Mover para a etapa:</Label>
                        <Select value={l.stage} onValueChange={(v) => void moveLead(l.id, v)}>
                          <SelectTrigger className="mt-1 h-8 text-xs"><SelectValue placeholder="Mover para..." /></SelectTrigger>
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
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="conversas" className="mt-4">
            <TabHeader
              icon={MessageCircle}
              title="Conversas do WhatsApp"
              desc="Aqui chegam as mensagens dos seus leads. Clique numa conversa para ler e responder — a Eva atende sozinha quando está ativa."
              action={whatsConnected ? <Badge className="bg-gradient-to-r from-teal-500 to-blue-600 px-3 py-1.5 shadow-md shadow-teal-600/25">WhatsApp conectado</Badge> : <Button className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" onClick={() => setTab("integracoes")}><Plug className="h-4 w-4" /> Conectar WhatsApp</Button>}
            />
            {!whatsConnected && (
              <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                O WhatsApp ainda não está conectado — as conversas só aparecem depois da conexão na aba Integrações.
              </p>
            )}
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-sm lg:col-span-1">
                <CardHeader className="pb-2"><CardTitle className="text-base">Suas conversas ({convs.length})</CardTitle><CardDescription>As mais recentes primeiro.</CardDescription></CardHeader>
                <CardContent>
                  {convs.length === 0 ? (
                    <EmptyState
                      icon={MessageCircle}
                      title="Nenhuma conversa ainda"
                      desc="Quando um lead falar no WhatsApp da empresa, a conversa aparece aqui e a Eva responde na hora."
                      action={<Button variant="outline" onClick={() => setTab("integracoes")}>Conectar WhatsApp</Button>}
                    />
                  ) : (
                    <ul className="space-y-2">
                      {convs.map((c) => (
                        <li key={c.id}>
                          <button
                            onClick={() => void openConversation(c)}
                            className={`w-full rounded-2xl border p-3.5 text-left transition-all duration-200 hover:border-teal-200 hover:bg-teal-50/60 ${openConv?.id === c.id ? "border-teal-400 bg-teal-50 ring-2 ring-teal-500/25" : "border-slate-200/80 bg-white"}`}
                          >
                            <p className="font-medium">{c.contact_name}</p>
                            <p className="text-xs text-slate-500">{c.phone ?? "Sem telefone"} · {fmtDate(c.last_message_at)}</p>
                            {c.eva_active ? <Badge className="mt-1 bg-gradient-to-r from-teal-500 to-blue-600">Eva ativa</Badge> : <Badge variant="outline" className="mt-1">Eva pausada</Badge>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
              <Card className="shadow-sm lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{openConv ? `Conversa com ${openConv.contact_name}` : "Selecione uma conversa"}</CardTitle>
                  <CardDescription>{openConv ? `${openConv.phone ?? "Sem telefone"} · ${openConv.eva_active ? "A Eva está atendendo esta conversa" : "A Eva está pausada aqui — só você responde"}` : "Escolha uma conversa na lista ao lado para ver as mensagens e responder."}</CardDescription>
                </CardHeader>
                <CardContent>
                  {!openConv ? (
                    <EmptyState icon={MessageCircle} title="Nada selecionado" desc="Clique numa conversa na lista para abrir o histórico, responder ou pedir ajuda da Eva." />
                  ) : (
                    <>
                      <div className="max-h-96 space-y-2.5 overflow-y-auto rounded-3xl bg-gradient-to-b from-teal-50/70 to-blue-50/60 p-4 ring-1 ring-slate-200/70">
                        {chatMsgs.length === 0 ? (
                          <p className="text-sm text-slate-500">Nenhuma mensagem ainda nesta conversa.</p>
                        ) : (
                          chatMsgs.map((m) => (
                            <div key={m.id} className={`max-w-[85%] rounded-2xl p-3 text-sm shadow-sm ${m.sender === "humano" ? "ml-auto rounded-br-md bg-gradient-to-br from-blue-600 to-cyan-600 text-white" : m.sender === "eva" || m.sender === "ia" ? "rounded-bl-md bg-white ring-1 ring-teal-200/80" : "rounded-bl-md bg-white ring-1 ring-slate-200"}`}>
                              <p className={`text-xs font-semibold ${m.sender === "humano" ? "text-blue-100" : "text-teal-700"}`}>{m.sender === "humano" ? "Você" : m.sender === "eva" || m.sender === "ia" ? "Eva" : m.sender}</p>
                              <p>{m.body}</p>
                              <p className={`text-[11px] ${m.sender === "humano" ? "text-blue-100/80" : "text-slate-400"}`}>{fmtDate(m.created_at)}</p>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Digite sua resposta..." onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void sendReply(); } }} />
                        <Button onClick={() => void sendReply()} disabled={sending || !reply.trim()} className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110">
                          <Send className="h-4 w-4" /> Enviar
                        </Button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => void askEvaNow()} disabled={sending}>
                          <Bot className="h-4 w-4" /> Pedir resposta da Eva
                        </Button>
                        <Button variant="outline" onClick={() => void toggleEva(openConv)}>
                          <Bot className="h-4 w-4" /> {openConv.eva_active ? "Pausar Eva aqui" : "Reativar Eva aqui"}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setAssistantOpen(true)}>
                          <HelpCircle className="h-4 w-4" /> Não sei o que responder
                        </Button>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="campanhas" className="mt-4">
            <TabHeader
              icon={Megaphone}
              title="Campanhas de disparo"
              desc="Envie a mesma mensagem para vários leads de uma etapa de uma vez — no WhatsApp ou por ligação. Use {nome} na mensagem para chamar cada lead pelo nome."
            />
            <div className="mb-4 flex flex-wrap gap-2 text-sm">
              <Badge variant="outline" className="bg-white px-3 py-1.5">{campaigns.length} campanha(s)</Badge>
              <Badge variant="outline" className="bg-white px-3 py-1.5">{campaigns.reduce((a, c) => a + (c.sent || 0), 0)} enviada(s)</Badge>
              <Badge variant="outline" className="bg-white px-3 py-1.5">{campaigns.reduce((a, c) => a + (c.failed || 0), 0)} falha(s)</Badge>
            </div>
            <Card className="mb-4 shadow-sm">
              <CardHeader className="pb-2"><CardTitle className="text-base">Criar nova campanha</CardTitle><CardDescription>Passo 1: nome e mensagem. Passo 2: canal e público. Passo 3: clicar em “Disparar” no cartão da campanha.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={createCampaign} className="space-y-3">
                  <div><Label>Nome da campanha *</Label><Input value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="Ex.: Oferta de fim de semana" required /></div>
                  <div><Label>Mensagem *</Label><Textarea value={campMsg} onChange={(e) => setCampMsg(e.target.value)} placeholder="Ex.: Olá {nome}! Temos uma oferta especial para você." required /></div>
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
                      <Label>Enviar para quem?</Label>
                      <Select value={campStage || "todas"} onValueChange={(v) => setCampStage(v === "todas" ? "" : v)}>
                        <SelectTrigger><SelectValue placeholder="Todas as etapas" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="todas">Todos os leads</SelectItem>
                          {STAGES.map((s) => (
                            <SelectItem key={s.id} value={s.id}>Só leads em: {s.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button type="submit" className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" disabled={!companyId || busy === "campanha"}>{busy === "campanha" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />} Criar campanha</Button>
                </form>
              </CardContent>
            </Card>
            {campaigns.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="Nenhuma campanha ainda"
                desc="Crie a primeira no formulário acima: escreva a mensagem, escolha para quem enviar e depois clique em “Disparar”. Comece com os leads novos ou qualificados."
                action={totalLeads === 0 ? <Button variant="outline" onClick={() => setTab("funil")}>Cadastrar leads primeiro</Button> : undefined}
              />
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {campaigns.map((c) => {
                  const donePct = c.total > 0 ? Math.round((c.sent / c.total) * 100) : 0;
                  return (
                  <Card key={c.id} className="shadow-sm">
                    <CardHeader className="pb-2">
                      <CardTitle className="flex items-center justify-between gap-2 text-base">
                        {c.name}
                        <Badge variant={c.status === "rascunho" ? "outline" : "default"}>{c.status}</Badge>
                      </CardTitle>
                      <CardDescription>
                        {c.channel === "ligacao" ? "Ligação" : "WhatsApp"} · {c.target_stage ? `Só: ${stageLabel(c.target_stage)}` : "Todos os leads"}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{c.message}</p>
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-slate-500"><span>Enviados: {c.sent} de {c.total}</span><span>{donePct}%</span></div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${donePct}%` }} /></div>
                        <p className="mt-1 text-xs text-slate-500">Falhas: {c.failed}</p>
                      </div>
                      <Button size="sm" className="mt-3 bg-gradient-to-r from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/25 hover:brightness-110" onClick={() => void dispatch(c)} disabled={dispatchingId !== null}>
                        {dispatchingId === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />} {dispatchingId === c.id ? "Disparando..." : "Disparar agora"}
                      </Button>
                    </CardContent>
                  </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="agente" className="mt-4">
            <TabHeader
              icon={Bot}
              title="Agente IA — Eva"
              desc="Aqui você ensina a Eva como vender no WhatsApp: o nome dela, o tom de voz e o roteiro. Ela responde na hora, qualifica de 0 a 100 e só apresenta o preço que você cadastrou."
              action={<Button variant="outline" onClick={() => setTab("conversas")}><MessageCircle className="h-4 w-4" /> Ver conversas da Eva</Button>}
            />
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-sm lg:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Configurar a {agentName}</CardTitle>
                  <CardDescription>Salve e a Eva já passa a atender com essas configurações.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveAgent} className="space-y-4">
                    <div>
                      <Label htmlFor="agent-nome">Nome da agente</Label>
                      <Input id="agent-nome" value={agentName} onChange={(e) => setAgentName(e.target.value)} />
                      <p className="mt-1 text-xs text-slate-500">É assim que ela se apresenta aos leads.</p>
                    </div>
                    <div>
                      <Label htmlFor="agent-tom">Tom de voz</Label>
                      <Input id="agent-tom" value={agentTone} onChange={(e) => setAgentTone(e.target.value)} placeholder="Ex.: simpática, direta e profissional" />
                      <p className="mt-1 text-xs text-slate-500">Exemplo: “simpática e direta”, “formal”, “descontraída”.</p>
                    </div>
                    <div>
                      <Label htmlFor="agent-script">Roteiro de vendas</Label>
                      <Textarea id="agent-script" rows={8} value={agentScript} onChange={(e) => setAgentScript(e.target.value)} placeholder="Ex.: 1) Cumprimente o lead pelo nome. 2) Pergunte o que ele procura. 3) Apresente a oferta cadastrada. 4) Contorne objeções. 5) Feche a venda e confirme os dados." />
                      <p className="mt-1 text-xs text-slate-500">Dica: escreva os passos na ordem — cumprimento, pergunta, oferta, objeção, fechamento.</p>
                    </div>
                    <Button type="submit" className="bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" disabled={!companyId || busy === "agente"}>{busy === "agente" ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Salvar configurações</Button>
                  </form>
                </CardContent>
              </Card>
              <div className="space-y-4">
                <Card className="border-emerald-200 bg-emerald-50 shadow-sm">
                  <CardHeader className="pb-2"><CardTitle className="text-base">Como a {agentName} trabalha</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="space-y-2 text-sm text-slate-700">
                      <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Responde na hora, 24h por dia</li>
                      <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Qualifica cada lead de 0 a 100</li>
                      <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Apresenta a oferta e contorna objeções</li>
                      <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Passa para um humano quando pedem</li>
                    </ul>
                  </CardContent>
                </Card>
                <Card className="shadow-sm">
                  <CardHeader className="pb-2"><CardTitle className="text-base">Status</CardTitle></CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p className="flex items-center justify-between">WhatsApp <Badge variant={whatsConnected ? "default" : "outline"}>{whatsConnected ? "conectado" : "não conectado"}</Badge></p>
                    <p className="flex items-center justify-between">Conversas atendidas <Badge variant="outline">{convs.length}</Badge></p>
                    {!whatsConnected && (
                      <Button size="sm" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" onClick={() => setTab("integracoes")}>
                        <Plug className="h-4 w-4" /> Conectar WhatsApp para ativar a Eva
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="integracoes" className="mt-4">
            <TabHeader
              icon={Plug}
              title="Integrações"
              desc="Conecte o WhatsApp da sua empresa e as ligações. Sem o WhatsApp conectado, a Eva não consegue atender — por isso comece por aqui."
            />
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              {(["evolution", "meta", "twilio"] as const).map((p, i) => {
                const label = p === "evolution" ? "WhatsApp — Evolution API" : p === "meta" ? "WhatsApp — Meta (oficial)" : "Ligações — Twilio";
                const st = integStatus(p);
                const ok = st === "conectado";
                return (
                  <Card key={p} className={`shadow-sm ${ok ? "border-emerald-300 bg-emerald-50" : ""}`}>
                    <CardContent className="pt-4">
                      <p className="flex items-center gap-2 text-sm font-semibold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-sm">{i + 1}</span>{label}</p>
                      <p className="mt-2 flex items-center justify-between text-sm">
                        <Badge variant={ok ? "default" : "outline"}>{ok ? "Conectado" : st}</Badge>
                        {st !== "não conectado" && <Button size="sm" variant="outline" onClick={() => void disconnect(p)}>Desconectar</Button>}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <p className="mb-4 rounded-xl border bg-white p-3 text-sm text-slate-600 shadow-sm">
              <ShieldCheck className="mr-1 inline h-4 w-4 text-emerald-600" />
              Por segurança, as credenciais salvas nunca são exibidas aqui — apenas o provedor e o status.
            </p>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base"><Phone className="h-5 w-5 text-emerald-600" /> 1 · Evolution API</CardTitle>
                  <CardDescription>Conecte o WhatsApp via QR code — o jeito mais rápido.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={connectEvo} className="space-y-3">
                    <div><Label>URL da API Evolution *</Label><Input value={evoUrl} onChange={(e) => setEvoUrl(e.target.value)} placeholder="https://sua-api-evolution.com" required /></div>
                    <div><Label>Chave da API *</Label><Input value={evoKey} onChange={(e) => setEvoKey(e.target.value)} placeholder="Sua chave da Evolution" type="password" required /></div>
                    <div><Label>Nome da instância *</Label><Input value={evoInstance} onChange={(e) => setEvoInstance(e.target.value)} placeholder="Ex.: sennx-empresa (letras, números, - ou _)" required /></div>
                    <Button type="submit" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110">Conectar e gerar QR code</Button>
                  </form>
                  {evoQr && (
                    <div className="mt-4 text-center">
                      <img src={evoQr.startsWith("data:") ? evoQr : `data:image/png;base64,${evoQr}`} alt="QR code do WhatsApp" className="mx-auto max-w-[220px] rounded-lg border" />
                      <p className="mt-2 text-xs text-slate-500">Passo final: escaneie com o WhatsApp da empresa e depois clique em “Verificar status”.</p>
                    </div>
                  )}
                  <Button variant="outline" className="mt-3 w-full" onClick={() => void checkEvo()}>
                    <RefreshCw className="h-4 w-4" /> Verificar status
                  </Button>
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base"><MessageCircle className="h-5 w-5 text-blue-600" /> 2 · Meta — WhatsApp oficial</CardTitle>
                  <CardDescription>Use a API oficial do WhatsApp Business, com token.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveMeta} className="space-y-3">
                    <div><Label>Token de acesso *</Label><Input value={metaToken} onChange={(e) => setMetaToken(e.target.value)} placeholder="Token da Meta" type="password" required /></div>
                    <div><Label>Phone Number ID *</Label><Input value={metaPhoneId} onChange={(e) => setMetaPhoneId(e.target.value)} placeholder="ID do número no Meta" required /></div>
                    <Button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/25 hover:brightness-110">Salvar e validar Meta</Button>
                  </form>
                  <p className="mt-3 text-xs text-slate-500">Você encontra o token e o Phone Number ID no painel do Meta for Developers, no app do WhatsApp Business.</p>
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base"><PhoneCall className="h-5 w-5 text-blue-600" /> 3 · Twilio — Ligações</CardTitle>
                  <CardDescription>Para campanhas de ligação para os leads.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={saveTwilio} className="space-y-3">
                    <div><Label>Account SID *</Label><Input value={twSid} onChange={(e) => setTwSid(e.target.value)} placeholder="AC..." required /></div>
                    <div><Label>Auth Token *</Label><Input value={twToken} onChange={(e) => setTwToken(e.target.value)} placeholder="Token da Twilio" type="password" required /></div>
                    <div><Label>Número de origem *</Label><Input value={twFrom} onChange={(e) => setTwFrom(e.target.value)} placeholder="+55..." required /></div>
                    <Button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/25 hover:brightness-110">Salvar e validar Twilio</Button>
                  </form>
                  <p className="mt-3 text-xs text-slate-500">Sem a Twilio, as campanhas de ligação ficam como “pendente” — nunca são fingidas como feitas.</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {tenant.isSuperAdmin && (
            <TabsContent value="admin" className="mt-4">
              <TabHeader
                icon={ShieldCheck}
                title="Admin — Sennx"
                desc="Área exclusiva da equipe Sennx: criar usuários para as empresas clientes e acompanhar as empresas cadastradas. Cada usuário só vê a empresa dele."
              />
              <div className="mb-4 flex flex-wrap gap-2 text-sm">
                <Badge variant="outline" className="bg-white px-3 py-1.5">{companies.length} empresa(s) cadastrada(s)</Badge>
                <Badge variant="outline" className="bg-white px-3 py-1.5">{tenant.companyName ?? "Sua empresa"} · Plano {tenant.planName ?? "—"}</Badge>
              </div>
              <Card className="mb-4 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Acesso aos sistemas Sennx</CardTitle>
                  <CardDescription>Abra cada sistema em uma nova aba para administrar ou passar o acesso à empresa cliente.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { nome: "Sennx Mobilidade", desc: "Central de corridas e Eva no WhatsApp · R$ 197/mês", url: "https://sennx-mobilidade.vercel.app", Icon: Car },
                      { nome: "Sennx CRM", desc: "Produtos, estoque e Eva integrada · R$ 197/mês", url: "https://sennx-crm.vercel.app", Icon: LayoutDashboard },
                      { nome: "Sennx SDR IA", desc: "Eva vendendo e qualificando no WhatsApp · R$ 197/mês", url: "https://sennx-sdr-ia.vercel.app", Icon: BotMessageSquare },
                    ].map(({ nome, desc, url, Icon }) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50 via-white to-blue-50 p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-teal-300 hover:shadow-xl hover:shadow-teal-600/10"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 via-cyan-600 to-blue-700 text-white shadow-lg shadow-teal-600/25">
                            <Icon className="h-5 w-5" />
                          </span>
                          <ExternalLink className="h-4 w-4 text-teal-600 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </div>
                        <p className="mt-3 font-semibold text-slate-900">{nome}</p>
                        <p className="mt-1 text-sm text-slate-600">{desc}</p>
                        <p className="mt-2 break-all text-xs font-medium text-teal-700">{url.replace("https://", "")}</p>
                      </a>
                    ))}
                  </div>
                </CardContent>
              </Card>
              <Card className="mb-4 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Criar empresa cliente</CardTitle>
                  <CardDescription>
                    Cadastre a empresa, vincule o projeto e defina a mensalidade. A primeira fatura vence em 30 dias; sem pagar, o acesso bloqueia 7 dias após o vencimento.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createCompany} className="grid gap-3 sm:grid-cols-2">
                    <div><Label>Nome da empresa *</Label><Input value={coName} onChange={(e) => setCoName(e.target.value)} placeholder="Ex.: Central de Corridas Marataízes" required /></div>
                    <div><Label>Projeto *</Label><Select value={coProject} onValueChange={setCoProject}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="mobilidade">Sennx Mobilidade</SelectItem>
                        <SelectItem value="sennx-crm">Sennx CRM</SelectItem>
                        <SelectItem value="sennx-sdr-ia">Sennx SDR IA</SelectItem>
                      </SelectContent>
                    </Select></div>
                    <div><Label>Responsável *</Label><Input value={coResponsible} onChange={(e) => setCoResponsible(e.target.value)} placeholder="Nome do responsável" required /></div>
                    <div><Label>Contato (WhatsApp/e-mail) *</Label><Input value={coContact} onChange={(e) => setCoContact(e.target.value)} placeholder="(28) 99999-9999" required /></div>
                    <div><Label>Mensalidade (R$)</Label><Input value={coMonthly} onChange={(e) => setCoMonthly(e.target.value)} placeholder="Ex.: 197,00" inputMode="decimal" /></div>
                    <div className="flex items-end"><Button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/25 hover:brightness-110">
                      Criar empresa
                    </Button></div>
                  </form>
                </CardContent>
              </Card>
              <Card className="mb-4 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Criar usuário de empresa</CardTitle>
                  <CardDescription>
                    Passo 1: escolha a empresa e o cargo. Passo 2: preencha nome, e-mail e senha. O usuário já nasce com acesso só àquela empresa.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={createUser} className="grid gap-3 sm:grid-cols-2">
                    <div><Label>Empresa *</Label><Select value={admCompany} onValueChange={setAdmCompany}>
                      <SelectTrigger><SelectValue placeholder="Selecione a empresa *" /></SelectTrigger>
                      <SelectContent>
                        {companies.map((c) => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select></div>
                    <div><Label>Cargo *</Label><Select value={admRole} onValueChange={setAdmRole}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="agent">Agente (vendedor)</SelectItem>
                        <SelectItem value="company_admin">Administrador da empresa</SelectItem>
                      </SelectContent>
                    </Select></div>
                    <div><Label>Nome completo *</Label><Input value={admName} onChange={(e) => setAdmName(e.target.value)} placeholder="Nome do usuário" required /></div>
                    <div><Label>E-mail *</Label><Input value={admEmail} onChange={(e) => setAdmEmail(e.target.value)} type="email" placeholder="usuario@empresa.com" required /></div>
                    <div><Label>Senha *</Label><Input value={admPass} onChange={(e) => setAdmPass(e.target.value)} type="password" placeholder="Senha inicial (mín. 8 caracteres)" minLength={8} required /></div>
                    <div className="flex items-end"><Button type="submit" className="w-full bg-gradient-to-r from-teal-500 via-cyan-600 to-blue-600 shadow-lg shadow-teal-600/25 hover:brightness-110" disabled={!admCompany}>
                      Criar usuário
                    </Button></div>
                  </form>
                  <p className="mt-3 text-xs text-slate-500">Se aparecer “e-mail já registrado”, esse e-mail já tem conta — use outro e-mail ou apague o usuário em Supabase → Authentication → Users.</p>
                </CardContent>
              </Card>
              <Card className="shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Empresas cadastradas ({companies.length})</CardTitle>
                  <CardDescription>Cada empresa cliente e qual sistema Sennx ela usa, com responsável, mensalidade, fatura, status e usuários de acesso.</CardDescription>
                </CardHeader>
                <CardContent>
                  {companies.length > 0 && (
                    <div className="mb-4 flex flex-wrap gap-2 text-sm">
                      {Object.entries(PROJECT_LABELS).map(([key, label]) => (
                        <Badge key={key} variant="outline" className="bg-teal-50 px-3 py-1.5 text-teal-800">
                          {label}: {companies.filter((c) => c.project && projectLabel(c.project) === label).length}
                        </Badge>
                      ))}
                      <Badge variant="outline" className="bg-white px-3 py-1.5">
                        Ativados: {companies.filter((c) => companyStatusOption(c.status) === "ativado").length} · Cancelados: {companies.filter((c) => c.status === "cancelada").length} · Bloqueados: {companies.filter((c) => c.status === "bloqueada").length}
                      </Badge>
                    </div>
                  )}
                  {companies.length === 0 ? (
                    <EmptyState icon={ShieldCheck} title="Nenhuma empresa cadastrada" desc="Use o formulário Criar empresa cliente acima para cadastrar a primeira empresa." />
                  ) : (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full min-w-[820px] text-left text-sm">
                        <thead>
                          <tr className="bg-gradient-to-r from-teal-50 to-blue-50 text-xs uppercase tracking-wide text-slate-600">
                            <th className="px-4 py-3 font-semibold">Empresa</th>
                            <th className="px-4 py-3 font-semibold">Sistema</th>
                            <th className="px-4 py-3 font-semibold">Responsável / contato</th>
                            <th className="px-4 py-3 font-semibold">Mensalidade</th>
                            <th className="px-4 py-3 font-semibold">Status da empresa</th>
                            <th className="px-4 py-3 font-semibold">Fatura</th>
                            <th className="px-4 py-3 font-semibold">Usuários</th>
                          </tr>
                        </thead>
                        <tbody>
                          {companies.map((c) => {
                            const url = projectUrl(c.project);
                            const users = c.users ?? [];
                            return (
                              <tr key={c.id} className="border-t border-slate-100 align-top hover:bg-teal-50/40">
                                <td className="px-4 py-3">
                                  <span className="flex items-center gap-2 font-semibold text-slate-900">
                                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.status === "bloqueada" ? "bg-red-500" : c.status === "cancelada" ? "bg-slate-400" : c.status === "trial" ? "bg-amber-500" : "bg-emerald-500"}`} />
                                    {c.name}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  {c.project ? (
                                    url ? (
                                      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline">
                                        {projectLabel(c.project)} <ExternalLink className="h-3.5 w-3.5" />
                                      </a>
                                    ) : (
                                      <span className="font-medium text-teal-700">{projectLabel(c.project)}</span>
                                    )
                                  ) : (
                                    <span className="text-slate-400">Sem sistema vinculado</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  <span className="block font-medium text-slate-800">{c.responsible ?? "—"}</span>
                                  <span className="block text-xs">{c.contact ?? ""}</span>
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-800">
                                  {`${brl((c.monthly_cents || 19700) / 100)}/mês`}
                                </td>
                                <td className="px-4 py-3">
                                  <Badge variant="outline" className={c.status === "bloqueada" ? "border-red-200 bg-red-50 text-red-700" : c.status === "cancelada" ? "border-slate-300 bg-slate-100 text-slate-600" : c.status === "trial" ? "border-amber-200 bg-amber-50 text-amber-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}>
                                    {companyStatusLabel(c.status)}
                                  </Badge>
                                  <Select
                                    value={companyStatusOption(c.status)}
                                    onValueChange={(v) => void changeCompanyStatus(c, v as CompanyStatusOption)}
                                    disabled={statusBusyId === c.id}
                                  >
                                    <SelectTrigger className="mt-2 w-[150px]" aria-label={`Status da empresa ${c.name}`}>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="ativado">✅ Ativado</SelectItem>
                                      <SelectItem value="cancelado">🚫 Cancelado</SelectItem>
                                      <SelectItem value="bloqueado">🔒 Bloqueado</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  {statusBusyId === c.id && <span className="mt-1 block text-xs text-slate-400">Salvando…</span>}
                                </td>
                                <td className="px-4 py-3">
                                  {c.latest_invoice ? (
                                    <span className="mt-1.5 block text-xs text-slate-500">
                                      Fatura {c.latest_invoice.reference_month}: {brl(c.latest_invoice.amount_cents / 100)} · {c.latest_invoice.status} · vence {c.latest_invoice.due_date.split("-").reverse().join("/")}
                                    </span>
                                  ) : (
                                    <span className="mt-1.5 block text-xs text-slate-400">Sem fatura</span>
                                  )}
                                  {c.latest_invoice?.status === "pendente" && (
                                    <Button size="sm" variant="outline" className="mt-2" onClick={() => void markPaid(c.latest_invoice!.id)}>Marcar fatura paga</Button>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  {users.length === 0 ? (
                                    <span className="text-slate-400">Nenhum usuário — crie no formulário acima</span>
                                  ) : (
                                    <ul className="space-y-1">
                                      {users.map((u) => (
                                        <li key={u.id} className="text-xs">
                                          <span className="font-medium text-slate-800">{u.name ?? u.email ?? "Usuário"}</span>
                                          {u.email && u.name ? <span className="block text-slate-500">{u.email}</span> : null}
                                          <span className="text-slate-400">{userRoleLabel(u.role)}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </main>

      {/* Assistente de ajuda — Eva, em todas as abas */}
      {assistantOpen ? (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-teal-600 via-cyan-700 to-blue-800 px-4 py-3 text-white">
            <p className="flex items-center gap-2 font-semibold">
              <Bot className="h-5 w-5" /> Eva — sua assistente
            </p>
            <button onClick={() => setAssistantOpen(false)} aria-label="Fechar assistente" className="rounded p-1 hover:bg-white/20">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="max-h-[55vh] space-y-3 overflow-y-auto p-4">
            <div className="rounded-xl bg-emerald-50 p-3 text-sm text-slate-700">
              <p className="flex items-center gap-2 font-semibold text-emerald-800"><Lightbulb className="h-4 w-4" /> Como posso ajudar?</p>
              <p className="mt-1">Pergunte sobre esta tela ou peça o próximo passo — uso os seus dados reais do sistema.</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Próximos passos para você</p>
              <ul className="mt-1 space-y-1.5">
                {assistantSuggestions().map((sug) => (
                  <li key={sug} className="flex gap-2 rounded-lg border bg-slate-50 p-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {sug}
                  </li>
                ))}
              </ul>
            </div>
            {assistantAnswer && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-700">{assistantAnswer}</div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline" onClick={() => setAssistantAnswer(assistantReply("tela"))}>Explicar esta tela</Button>
              <Button size="sm" variant="outline" onClick={() => setAssistantAnswer(assistantReply("proximo"))}>Qual o próximo passo?</Button>
              <Button size="sm" variant="outline" onClick={() => setAssistantAnswer(assistantReply("lead"))}>Como criar um lead?</Button>
              <Button size="sm" variant="outline" onClick={() => setAssistantAnswer(assistantReply("campanha"))}>Como criar campanha?</Button>
              <Button size="sm" variant="outline" className="col-span-2" onClick={() => setAssistantAnswer(assistantReply("whatsapp"))}>Como conectar o WhatsApp?</Button>
            </div>
            <p className="text-center text-[11px] text-slate-400">A Eva ajuda com o sistema. Para vender, ela precisa do WhatsApp conectado.</p>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setAssistantOpen(true)}
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 to-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-xl hover:brightness-110"
          aria-label="Abrir assistente de ajuda"
        >
          <BotMessageSquare className="h-5 w-5" /> Precisa de ajuda?
        </button>
      )}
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
      companies?: { name?: string; status?: string; plans?: { name?: string } } | null;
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
      companyStatus: p?.companies?.status ?? null,
    };
  }

  // Só no cliente, após montar: verifica se já há sessão ativa.
  useEffect(() => {
    if (!mounted) return;
    // Chegou pelo link de recuperação (ou link expirado): vai ao login,
    // onde a tela de definir nova senha / o aviso de link expirado aparece.
    if (VEIO_DE_RECUPERACAO || HASH_INICIAL.includes("error")) {
      setView("login");
      return;
    }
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

  if (view === "app" && tenant && (tenant.companyStatus === "bloqueada" || tenant.companyStatus === "cancelada") && !tenant.isSuperAdmin) {
    const cancelled = tenant.companyStatus === "cancelada";
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-xl font-bold">{cancelled ? "Acesso cancelado" : "Acesso bloqueado"}</h1>
        <p className="text-sm text-slate-600">
          {cancelled
            ? "O acesso da sua empresa foi cancelado. Fale com a Sennx Evolutia para reativar."
            : "O acesso da sua empresa está bloqueado. Fale com a Sennx Evolutia para regularizar e reativar o acesso."}
        </p>
        <Button variant="outline" onClick={() => void handleLogout()}>Sair</Button>
      </main>
    );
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
