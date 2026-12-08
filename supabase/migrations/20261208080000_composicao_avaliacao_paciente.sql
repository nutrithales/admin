create or replace function public.ultima_avaliacao_paciente()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'data', a.data,
    'resumo', r.resumo,
    'peso_kg', a.peso_kg,
    'massa_magra_kg', a.massa_magra_kg,
    'massa_gorda_kg', a.massa_gorda_kg,
    'gordura_pct', a.percentual_gordura,
    'agua_kg', a.medidas_extra->'agua_calculada_kg',
    'agua_pct', a.medidas_extra->'agua_calculada_pct',
    'imc', a.medidas_extra->'imc',
    'rcq', a.medidas_extra->'relacao_cintura_quadril',
    'torax_cm', a.medidas_extra->'torax_cm',
    'cintura_cm', a.circunferencia_cintura_cm,
    'quadril_cm', a.circunferencia_quadril_cm,
    'braco_dir_cm', a.medidas_extra->'braco_direito_cm',
    'braco_esq_cm', a.medidas_extra->'braco_esquerdo_cm',
    'coxa_dir_cm', a.medidas_extra->'coxa_direita_cm',
    'coxa_esq_cm', a.medidas_extra->'coxa_esquerda_cm',
    'panturrilha_dir_cm', a.medidas_extra->'panturrilha_direita_cm',
    'panturrilha_esq_cm', a.medidas_extra->'panturrilha_esquerda_cm'
  )
  from public.avaliacoes_fisicas a
  join public.avaliacoes_resumos_paciente r on r.avaliacao_id = a.id and r.auth_id = a.auth_id
  where a.auth_id = (select auth.uid()) and a.disponivel_paciente
  order by a.data desc nulls last, r.disponibilizado_em desc nulls last, a.id desc
  limit 1;
$$;

revoke all on function public.ultima_avaliacao_paciente() from public, anon;
grant execute on function public.ultima_avaliacao_paciente() to authenticated;
