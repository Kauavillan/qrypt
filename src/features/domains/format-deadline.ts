// O servidor roda em UTC: sem o fuso explícito, a hora sairia adiantada.
const formatter = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

/** Data e hora no horário de Brasília. */
export const formatDeadline = (date: Date) => formatter.format(date);
