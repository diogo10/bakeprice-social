import type { ContentMarket } from "./instagram-recommendations.js";

export type EditorialIdea = {
  id: string;
  priority: "high" | "medium" | "low";
  format: string;
  angle: string;
  hook: string;
  concept: string;
  rationale: string;
  cta: string;
};

export type EditorialSlot = {
  id: string;
  date: string;
  day: string;
  channel: "feed" | "stories";
  format: string;
  theme: string;
  objective: string;
  hook: string;
  concept: string;
  cta: string;
  sourceIdeaId: string;
};

const schedule = [
  { offset: 0, day: "Segunda-feira", channel: "stories" as const, objective: "Recolher dúvidas da audiência" },
  { offset: 1, day: "Terça-feira", channel: "feed" as const, objective: "Educar e gerar guardados" },
  { offset: 3, day: "Quinta-feira", channel: "feed" as const, objective: "Demonstrar o produto" },
  { offset: 4, day: "Sexta-feira", channel: "stories" as const, objective: "Reforçar a publicação da semana" },
  { offset: 5, day: "Sábado", channel: "feed" as const, objective: "Criar conversa e comunidade" },
];

function mondayOfIsoWeek(week: string): Date {
  const match = /^(\d{4})-W(\d{2})$/.exec(week);
  if (!match) throw new Error("Week must use ISO format YYYY-Www.");
  const year = Number(match[1]);
  const weekNumber = Number(match[2]);
  if (weekNumber < 1 || weekNumber > 53) throw new Error("ISO week must be between 01 and 53.");
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7) + (weekNumber - 1) * 7);
  const check = isoWeek(monday);
  if (check !== week) throw new Error("The requested ISO week does not exist.");
  return monday;
}

export function isoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function buildWeeklyEditorialPlan(
  ideas: EditorialIdea[],
  market: ContentMarket,
  week = isoWeek(new Date()),
): { market: ContentMarket; week: string; evidenceNote: string; slots: EditorialSlot[] } {
  if (!ideas.length) throw new Error("At least one content idea is required.");
  const monday = mondayOfIsoWeek(week);
  const localizedDays = market === "BR"
    ? ["Segunda-feira", "Terça-feira", "Quinta-feira", "Sexta-feira", "Sábado"]
    : ["Segunda-feira", "Terça-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
  const slots = schedule.map((entry, index) => {
    const idea = ideas[index % ideas.length]!;
    const date = new Date(monday);
    date.setUTCDate(date.getUTCDate() + entry.offset);
    return {
      id: `${week}-${entry.channel}-${index + 1}`,
      date: date.toISOString().slice(0, 10),
      day: localizedDays.find((day) => day === entry.day) ?? entry.day,
      channel: entry.channel,
      format: entry.channel === "stories" ? "Stories" : idea.format,
      theme: idea.angle,
      objective: entry.objective,
      hook: idea.hook,
      concept: idea.concept,
      cta: idea.cta,
      sourceIdeaId: idea.id,
    };
  });
  return {
    market,
    week,
    evidenceNote: "Plano heurístico baseado nas recomendações disponíveis; valida horários e temas com a tua audiência.",
    slots,
  };
}

export function buildEditorialDraft(slot: EditorialSlot, market: ContentMarket) {
  const hashtags = market === "BR"
    ? "#BakePrice #Confeitaria #Precificacao #GestaoDeNegocio #Confeiteira"
    : "#BakePrice #Pastelaria #Confeitaria #Precificacao #GestaoDeNegocio";
  const caption = [
    slot.hook,
    "",
    slot.concept,
    "",
    slot.cta,
    "",
    hashtags,
  ].join("\n");
  return {
    id: slot.id,
    market,
    date: slot.date,
    channel: slot.channel,
    format: slot.format,
    theme: slot.theme,
    caption,
    status: "draft" as const,
    approved: false as const,
    publicationEnabled: false as const,
  };
}

export function buildWeeklyEditorialDrafts(
  ideas: EditorialIdea[],
  market: ContentMarket,
  week?: string,
) {
  const plan = buildWeeklyEditorialPlan(ideas, market, week);
  return {
    ...plan,
    drafts: plan.slots.map((slot) => buildEditorialDraft(slot, market)),
    approvalRequired: true as const,
    publicationEnabled: false as const,
  };
}
