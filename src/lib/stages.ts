export const STAGES = [
  { id: "novo", label: "Novo lead" },
  { id: "contato", label: "Em contato" },
  { id: "qualificado", label: "Qualificado" },
  { id: "reuniao", label: "Reunião agendada" },
  { id: "proposta", label: "Proposta enviada" },
  { id: "negociacao", label: "Negociação" },
  { id: "ganho", label: "Fechado (ganho)" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];
export const STAGE_IDS = STAGES.map((s) => s.id) as [StageId, ...StageId[]];

export function stageLabel(id: string): string {
  return STAGES.find((s) => s.id === id)?.label ?? id;
}

export function brl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Score band used to color leads: 0-39 frio, 40-69 morno, 70-100 quente. */
export function scoreBand(score: number): "frio" | "morno" | "quente" {
  if (score >= 70) return "quente";
  if (score >= 40) return "morno";
  return "frio";
}

export function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}
