/**
 * Se o nome tem algo que se leia. Espaços de largura zero e afins não contam. É
 * só o aviso imediato: quem decide o que vale é o servidor.
 */
export function hasReadableName(name: string): boolean {
  return /[\p{L}\p{N}]/u.test(
    name.replace(/\p{Default_Ignorable_Code_Point}/gu, ""),
  );
}
