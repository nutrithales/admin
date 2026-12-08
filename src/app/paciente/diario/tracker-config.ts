export type TrackerConfig = { modo: "adesao"; inicio: string; refeicoes: { id: string; nome: string }[] };
export function isTracker(value: unknown): value is TrackerConfig {
  return !!value && typeof value === "object" && "modo" in value && value.modo === "adesao";
}

