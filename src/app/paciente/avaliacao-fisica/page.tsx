import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Avaliação física | Nutri Thales Rosa" };

const numeric = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const dateLabel = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo", dateStyle: "long",
});

export default async function AvaliacaoFisicaPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/paciente/login");

  const { data, error } = await supabase.rpc("ultima_avaliacao_paciente");
  if (error) {
    return <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link href="/paciente">Voltar à área do paciente</Link>
      <h1 className="text-lg font-bold sm:text-xl">Avaliação física</h1>
      <p>Não foi possível carregar sua avaliação agora. Tente novamente em instantes.</p>
    </main>;
  }
  if (!data || typeof data !== "object" || Array.isArray(data) || typeof data.data !== "string") redirect("/paciente");

  const indicators = [
    { name: "Peso", value: data.peso_kg, unit: "kg" },
    { name: "IMC", value: data.imc, unit: "kg/m²" },
    { name: "Cintura/quadril", value: data.rcq, unit: "" },
  ];
  const composition = [
    { name: "Massa magra", value: data.massa_magra_kg },
    { name: "Massa gorda", value: data.massa_gorda_kg, pct: data.gordura_pct },
    { name: "Água corporal estimada", value: data.agua_kg, pct: data.agua_pct },
  ].filter(({ value }) => typeof value === "number");
  const measures = [
    ["Tórax", data.torax_cm], ["Cintura", data.cintura_cm], ["Quadril", data.quadril_cm],
    ["Braço direito", data.braco_dir_cm], ["Braço esquerdo", data.braco_esq_cm],
    ["Coxa direita", data.coxa_dir_cm], ["Coxa esquerda", data.coxa_esq_cm],
    ["Panturrilha direita", data.panturrilha_dir_cm], ["Panturrilha esquerda", data.panturrilha_esq_cm],
  ] as const;
  const recordedMeasures = measures.filter(([, value]) => typeof value === "number");

  return <main className="min-h-screen bg-[#EEF2EF] px-4 py-6 text-[#16241C] sm:py-10">
    <div className="mx-auto max-w-xl space-y-5">
      <Link href="/paciente" className="text-sm font-semibold text-emerald-900 underline underline-offset-4">Voltar à área do paciente</Link>
      <header className="rounded-3xl bg-[#0E1A14] p-5 text-white sm:p-7">
        <h1 className="text-2xl font-bold">Avaliação física</h1>
        <p className="mt-1 text-sm text-white/80">{dateLabel.format(new Date(data.data))}</p>
        <dl className="mt-5 grid grid-cols-3 gap-1.5 sm:gap-2">
          {indicators.map(({ name, value, unit }) => typeof value === "number" && (
            <div key={name} className="min-w-0 rounded-xl bg-white/10 p-2 sm:p-3">
              <dt className="text-xs font-medium text-white/90">{name}</dt>
              <dd className="mt-1 text-lg font-bold sm:text-xl">{numeric.format(value)}{unit && <span className="text-xs"> {unit}</span>}</dd>
            </div>
          ))}
        </dl>
      </header>
      {typeof data.resumo === "string" && data.resumo.trim() && <section className="rounded-3xl bg-white p-5 sm:p-7">
        <h2 className="font-semibold">Resumo da avaliação</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm font-medium leading-relaxed">{data.resumo}</p>
      </section>}
      {!!composition.length && <section className="rounded-3xl bg-white p-5 sm:p-7">
        <h2 className="font-semibold">Composição corporal</h2>
        <dl className="mt-3 divide-y divide-emerald-950/10">
          {composition.map(({ name, value, pct }) => typeof value === "number" && (
            <div key={name} className="flex items-center justify-between gap-3 py-3 text-sm">
              <dt>{name}</dt>
              <dd className="text-right font-semibold tabular-nums">{numeric.format(value)} kg{typeof pct === "number" && <span className="block text-xs font-normal">{numeric.format(pct)}% do peso</span>}</dd>
            </div>
          ))}
        </dl>
        {typeof data.agua_kg === "number" && <p className="mt-2 text-xs text-slate-600">A água faz parte da massa magra.</p>}
      </section>}
      {!!recordedMeasures.length && <section className="rounded-3xl bg-white p-5 sm:p-7">
        <h2 className="font-semibold">Medidas corporais</h2>
        <dl className="mt-2 divide-y divide-emerald-950/10">
          {recordedMeasures.map(([name, value]) => typeof value === "number" && (
            <div key={name} className="flex items-center justify-between gap-3 py-3 text-sm">
              <dt>{name}</dt><dd className="font-semibold tabular-nums">{numeric.format(value)} cm</dd>
            </div>
          ))}
        </dl>
      </section>}
    </div>
  </main>;
}
