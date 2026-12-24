const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Formata centavos inteiros como moeda brasileira. */
export function formatCents(cents: number): string {
  return brl.format(cents / 100).replace(/\u00a0/g, ' ')
}
