"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

import type { TrackerConfig } from "./tracker-config";

type Entry = { status: "check" | "different"; note: string };
type Day = { refeicoes?: Record<string, Entry> };
type Row = { data: string; dados: Day };

const timeZone = "America/Sao_Paulo";
const dateLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
function move(day: string, amount: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
function label(day: string) { return dateLabel.format(new Date(day + "T12:00:00Z")); }

export default function MealTracker({ patientId, config, initialRecords, readOnly = false }: {
  patientId: string;
  config: TrackerConfig;
  initialRecords: Row[];
  readOnly?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [day, setDay] = useState(today);
  const [records, setRecords] = useState<Record<string, Day>>(() => Object.fromEntries(initialRecords.map(row => [row.data, row.dados])));
  const [draft, setDraft] = useState<Record<string, Entry>>(() => records[today]?.refeicoes ?? {});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState("");
  const weekStart = move(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, index) => move(weekStart, index));
  const currentWeekEnd = week[6];
  const recorded = week.flatMap(date => config.refeicoes.flatMap(meal => {
    const entry = records[date]?.refeicoes?.[meal.id];
    return entry ? [entry] : [];
  }));
  const trackedDays = week.filter(date => date >= config.inicio && date <= today);
  const checked = recorded.filter(entry => entry.status === "check").length;
  const score = recorded.length ? (10 * checked / recorded.length).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "—";
  const maxEntries = trackedDays.length * config.refeicoes.length;

  async function selectDay(next: string) {
    if (!next || next > today || next < config.inicio || dirty || busy) return;
    setBusy(true);
    setMessage("");
    const monday = move(next, -((new Date(next + "T12:00:00Z").getUTCDay() + 6) % 7));
    const { data, error } = await supabase.from("diario_registros").select("data,dados")
      .eq("paciente_id", patientId).gte("data", monday).lte("data", move(monday, 6));
    if (error) setMessage("Não foi possível carregar essa semana. Tente novamente.");
    else {
      const rows = (data ?? []) as unknown as Row[];
      setRecords(old => {
        const updated = { ...old };
        for (let index = 0; index < 7; index++) delete updated[move(monday, index)];
        for (const row of rows) updated[row.data] = row.dados;
        return updated;
      });
      setDraft(rows.find(row => row.data === next)?.dados.refeicoes ?? {});
      setDay(next);
    }
    setBusy(false);
  }

  function change(id: string, entry: Entry) {
    setDraft(current => ({ ...current, [id]: entry }));
    setDirty(true);
    setMessage("");
  }

  async function save() {
    if (busy || readOnly || !dirty) return;
    setBusy(true);
    setMessage("");
    const next = { ...records[day], refeicoes: draft };
    const { error } = await supabase.from("diario_registros").upsert(
      { paciente_id: patientId, data: day, dados: next }, { onConflict: "paciente_id,data" },
    );
    setBusy(false);
    if (error) { setMessage("Não foi possível salvar. As alterações continuam aqui para tentar de novo."); return; }
    setRecords(current => ({ ...current, [day]: next }));
    setDirty(false);
    setMessage("Registro salvo.");
  }

  return (
    <section className="mx-auto max-w-3xl space-y-5 rounded-3xl border border-emerald-100 bg-white p-4 text-slate-900 sm:p-6">
      {!readOnly && <Link href="/paciente" className="text-sm font-semibold text-emerald-800">Voltar à área do paciente</Link>}
      <header>
        <h1 className="text-2xl font-bold text-emerald-950">{readOnly ? "Histórico alimentar" : "Acompanhamento alimentar"}</h1>
        <p className="mt-1 text-sm font-medium text-slate-700">Marque suas refeições do dia. Se mudou o que estava no plano, conte o que comeu.</p>
      </header>
      <div className="rounded-2xl bg-emerald-50 p-4">
        <p className="text-sm font-semibold text-emerald-900">{currentWeekEnd < today ? "Nota da semana" : "Nota parcial"} · {label(week[0])} a {label(currentWeekEnd)}</p>
        <p className="text-3xl font-bold text-emerald-950">{score}{recorded.length > 0 && <span className="text-base"> / 10</span>}</p>
        <p className="mt-1 text-sm text-slate-700">{checked} checks em {recorded.length} refeições registradas · {maxEntries - recorded.length} pendentes</p>
        <p className="mt-1 text-xs font-medium text-slate-700">Só as refeições marcadas entram na nota.</p>
      </div>
      <label className="block text-sm font-semibold">
        Dia do registro
        <input type="date" lang="pt-BR" value={day} min={config.inicio} max={today} disabled={busy || dirty}
          onChange={event => void selectDay(event.target.value)} className="ml-3 min-h-11 rounded-lg border border-slate-300 px-2 py-1.5" />
      </label>
      <div className="grid grid-cols-7 gap-1" aria-label="Dias da semana">
        {week.map(date => <button key={date} type="button" disabled={date < config.inicio || date > today || busy || dirty}
          aria-pressed={date === day} onClick={() => void selectDay(date)}
          className="rounded-lg border border-slate-200 px-1 py-2 text-xs aria-pressed:border-emerald-600 aria-pressed:bg-emerald-100 disabled:opacity-50">
          {label(date)}<span className="mt-1 block">{config.refeicoes.filter(meal => records[date]?.refeicoes?.[meal.id]).length}/{config.refeicoes.length}</span>
        </button>)}
      </div>
      <div className="space-y-3">
        {config.refeicoes.map(meal => {
          const entry = draft[meal.id];
          return <fieldset key={meal.id} disabled={busy} className="rounded-xl border border-slate-200 px-3 pb-3">
            <legend className="px-1 font-semibold">{meal.nome}</legend>
            {readOnly ? <>
              <p className="text-sm">{entry?.status === "check" ? "Check" : entry?.status === "different" ? "Não check" : "Sem registro"}</p>
              {entry?.note && <p className="mt-1 whitespace-pre-wrap text-sm">{entry.note}</p>}
            </> : <>
              <div className="flex flex-wrap gap-2">
                {([["check", "Check"], ["different", "Não check"]] as const).map(([status, text]) =>
                  <button key={status} type="button" aria-pressed={entry?.status === status}
                    onClick={() => change(meal.id, { status, note: status === "different" ? entry?.note ?? "" : "" })}
                    className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold aria-pressed:border-emerald-600 aria-pressed:bg-emerald-100">{text}</button>)}
              </div>
              {entry?.status === "different" && <label className="mt-3 block text-sm">
                O que você comeu de diferente? <span className="text-slate-500">(opcional)</span>
                <textarea value={entry.note} maxLength={800} rows={2} onChange={event => change(meal.id, { ...entry, note: event.target.value })}
                  className="mt-1 block w-full rounded-lg border border-slate-300 p-2" />
              </label>}
            </>}
          </fieldset>;
        })}
      </div>
      {!readOnly && <button type="button" disabled={busy || !dirty} onClick={() => void save()}
        className="min-h-11 w-full rounded-xl bg-emerald-800 px-5 py-2.5 font-semibold text-white sm:w-auto disabled:opacity-50">Salvar dia</button>}
      <p role="status" className="text-sm text-slate-700">{message || (dirty ? "Salve o registro antes de escolher outro dia." : "")}</p>
    </section>
  );
}
