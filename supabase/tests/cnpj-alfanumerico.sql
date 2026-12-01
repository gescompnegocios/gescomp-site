begin;
do $$
declare
  valor text;
begin
  foreach valor in array array['12.ABC.345/01DE-35', '12abc34501de35', '11.222.333/0001-30', '11222333000130', '11.222.3330001-30', null]
  loop
    update public.configuracoes set empresa_cnpj = valor where id = 1;
    if not found or public.config_publica()->'empresa'->>'cnpj' is distinct from valor then
      raise exception 'Formato compatível não retornou na configuração pública';
    end if;
  end loop;
  foreach valor in array array['12.ABC.345/01DE-A5', '12.ABC.34501DE-35', '12.ÁBC.345/01DE-35']
  loop
    begin
      update public.configuracoes set empresa_cnpj = valor where id = 1;
      raise exception 'Banco aceitou CNPJ fora do formato esperado';
    exception when check_violation then
      null;
    end;
  end loop;
end $$;
rollback;
