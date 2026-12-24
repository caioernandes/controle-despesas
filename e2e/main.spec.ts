import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const EXAMPLE = '/?exemplo&hoje=2027-03-18'
const nav = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true }).click()
const row = (page: Page, name: string) => page.getByRole('listitem').filter({ has: page.getByRole('button', { name: `Abrir ${name}`, exact: true }) })

async function fill(page: Page, fields: Record<string, string>) {
  const dialog = page.getByRole('dialog')
  for (const [label, value] of Object.entries(fields)) await dialog.getByLabel(label, { exact: true }).fill(value)
}
async function save(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
async function addExpense(page: Page, kind: string, fields: Record<string, string>) {
  await page.getByRole('button', { name: 'Nova despesa' }).click()
  await page.getByRole('dialog').getByRole('button', { name: kind }).click()
  await fill(page, fields)
  await save(page)
}
/** Valor de um item do resumo no alto da tela. */
const fact = (page: Page, name: string) => page.locator('.sum > div').filter({ hasText: name }).locator('dd')

test.beforeEach(({ page }) => { page.on('pageerror', (e) => { throw e }) })

test('do zero: cadastra renda e despesas e vê a sobra do mês e de cada parte', async ({ page }) => {
  await page.goto('/?hoje=2027-01-25')
  await expect(page.getByRole('heading', { name: 'Comece por aqui' })).toBeVisible()
  await page.getByRole('link', { name: 'Cadastrar renda' }).click()

  await page.getByRole('button', { name: 'Nova renda' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Dia fixo' }).click()
  await fill(page, { Nome: 'Salário do dia 20', 'Valor líquido (opcional)': '3.000,00', Dia: '20' })
  await save(page)
  await page.getByRole('button', { name: 'Nova renda' }).click()
  await fill(page, { Nome: 'Salário do fim do mês', 'Valor líquido (opcional)': '4.000,00' })
  await page.getByRole('dialog').getByLabel('De quem é').selectOption({ label: 'Ana' })
  // O salário do último dia útil de dezembro entra em janeiro.
  await expect(page.getByRole('dialog').getByText('Cai em 31/12/2026 e entra em janeiro')).toBeVisible()
  await save(page)
  await expect(fact(page, 'Renda do mês')).toHaveText('R$ 7.000,00')

  await nav(page, 'Despesas')
  await addExpense(page, 'Cartão', { Nome: 'Cartão Azul', 'Dia do vencimento': '10' })
  await addExpense(page, 'Conta da casa', { Nome: 'Internet', 'Dia do vencimento': '28', 'Valor de todo mês (opcional)': '150' })
  await addExpense(page, 'Financiamento', { Nome: 'Carro', 'Dia do vencimento': '20', 'Valor da parcela': '1.000,50', 'Parcela desse mês': '15', 'Total de parcelas': '48' })
  await addExpense(page, 'Mensalidade', { Nome: 'Escola', 'Dia do vencimento': '5', 'Aluno ou escola': 'Aluno Teste', 'Valor de todo mês (opcional)': '500', 'Último mês (opcional)': '2027-12' })

  await nav(page, 'Início')
  const summary = page.getByRole('region', { name: 'Resumo do mês' })
  await expect(summary).toContainText('R$ 5.349,50')
  await expect(summary).toContainText('Ainda sem contar Cartão Azul')
  await expect(page.getByRole('region', { name: 'Salário do fim do mês' })).toContainText('R$ 3.350,00')
  await expect(page.getByRole('region', { name: 'Salário do dia 20' })).toContainText('R$ 1.999,50')
  await expect(page.getByRole('region', { name: 'Salário do dia 20' })).toContainText('Em uso')

  await nav(page, 'Mês')
  await expect(page.getByText('Parcela 15 de 48')).toBeVisible()
  await page.getByLabel('Valor de Cartão Azul', { exact: true }).fill('12.5')
  await page.getByRole('button', { name: 'Salvar valor de Cartão Azul' }).click()
  await expect(page.getByRole('alert')).toContainText('Não entendi')
  await page.getByLabel('Valor de Cartão Azul', { exact: true }).fill('2.000,00')
  await page.getByLabel('Valor de Cartão Azul', { exact: true }).press('Enter')
  await expect(fact(page, 'Total do mês')).toHaveText('R$ 3.650,50')
  await page.getByRole('button', { name: 'Abrir Cartão Azul' }).click()
  await fill(page, { 'Valor já pago': '500' })
  await save(page)
  await expect(row(page, 'Cartão Azul')).toContainText('Parcial, vencida')
  await expect(fact(page, 'Falta pagar')).toHaveText('R$ 3.150,50')

  await page.getByRole('button', { name: 'Pagar Internet' }).click()
  await expect(row(page, 'Internet')).toContainText('em 25/01, por Bruno')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByRole('button', { name: 'Pagar Internet' })).toBeVisible()
  await nav(page, 'Início')
  await expect(summary).toContainText('R$ 3.349,50')
})

test('conta do fim do mês entra no mês seguinte e pode ser paga antes', async ({ page }) => {
  await page.goto(EXAMPLE)
  const settle = page.getByRole('region', { name: 'Para resolver' })
  await expect(settle).toContainText('Conta em abril. Vence antes do salário de 31/03')
  const march = page.locator('.big')
  await expect(march).toHaveText('R$ 5.551,01')
  await settle.getByRole('button', { name: 'Pagar Internet' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Internet: pago' })).toBeVisible()
  await expect(march).toHaveText('R$ 5.551,01')
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await nav(page, 'Mês')
  await expect(row(page, 'Internet')).toContainText('em 18/03, por Bruno')
})

test('escolhe para um mês qual salário paga a conta', async ({ page }) => {
  await page.goto(`${EXAMPLE}#mes`)
  await page.getByRole('button', { name: 'Por salário' }).click()
  const first = page.getByRole('region', { name: 'Salário do fim do mês' })
  const second = page.getByRole('region', { name: 'Salário do dia 20' })
  await expect(second.getByRole('button', { name: 'Abrir Energia' })).toBeVisible()
  await page.getByRole('button', { name: 'Abrir Energia' }).click()
  await page.getByLabel('Qual salário paga, só neste mês').selectOption('first')
  await save(page)
  await expect(first.getByRole('button', { name: 'Abrir Energia' })).toBeVisible()
  await expect(first).toContainText('R$ 4.632,21')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Por salário' })).toHaveAttribute('aria-pressed', 'true')
})

test('busca e filtra no mês', async ({ page }) => {
  await page.goto(EXAMPLE)
  await page.getByRole('link', { name: '2 vencidas' }).click()
  await expect(page.locator('.mrow')).toHaveCount(2)
  await page.getByRole('button', { name: /Só as vencidas/ }).click()
  await expect(page.locator('.mrow')).toHaveCount(9)
  await page.getByLabel('Buscar despesa').fill('cartao')
  await expect(page.locator('.mrow')).toHaveCount(2)
  await page.getByLabel('De quem').selectOption({ label: 'Ana' })
  await expect(page.locator('.mrow')).toHaveCount(1)
  await page.getByLabel('Buscar despesa').fill('nada disso')
  await page.getByRole('button', { name: 'Mostrar todas' }).click()
  await expect(page.locator('.mrow')).toHaveCount(9)
})

test('avisa quando a outra pessoa mudou antes, sem apagar o que ela fez', async ({ page }) => {
  await page.goto(`${EXAMPLE}#mes`)
  await page.getByRole('button', { name: 'Abrir Energia' }).click()
  await page.evaluate(async () => {
    interface Row { id: string; expenseId: string; month: string; amountCents: number }
    const ana = (window as unknown as { demoAna: { listExpenses(): Promise<{ id: string; name: string }[]>; listPeriod(a: string, b: string): Promise<{ entries: Row[] }>; updateEntry(seen: Row, change: object): Promise<Row> } }).demoAna
    const energy = (await ana.listExpenses()).find((e) => e.name === 'Energia')!
    const entry = (await ana.listPeriod('2027-03-01', '2027-03-01')).entries.find((e) => e.expenseId === energy.id)!
    await ana.updateEntry(entry, { ...entry, paidCents: entry.amountCents, paidOn: '2027-03-17' })
  })
  await fill(page, { Observação: 'conferir leitura' })
  await page.getByRole('dialog').getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('por Ana')
  await expect(page.getByLabel('Valor já pago')).toHaveValue('436,10')
  await page.getByRole('button', { name: 'Fechar' }).click()
  await expect(row(page, 'Energia')).toContainText('em 17/03, por Ana')
})

test('recebe, desfaz e corrige uma renda', async ({ page }) => {
  await page.goto(`${EXAMPLE}#renda`)
  await expect(fact(page, 'Recebido')).toHaveText('R$ 8.350,00')
  await page.getByRole('button', { name: 'Recebi Salário Bruno, dia 20' }).click()
  await expect(fact(page, 'Recebido')).toHaveText('R$ 11.450,00')
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(fact(page, 'Recebido')).toHaveText('R$ 8.350,00')
  await page.getByRole('button', { name: 'Abrir Salário Bruno, dia 20' }).click()
  await fill(page, { 'Valor neste mês': '3.300,00' })
  await save(page)
  await expect(fact(page, 'Renda do mês')).toHaveText('R$ 11.650,00')
  await expect(fact(page, 'Deve sobrar')).toHaveText('R$ 5.751,01')
  // O valor corrigido vale só para o mês.
  await page.getByRole('button', { name: 'Próximo mês' }).click()
  await expect(row(page, 'Salário Bruno, dia 20')).toContainText('R$ 3.100,00')
})

test('muda o valor a partir de um mês, encerra, protege o que foi pago e exporta', async ({ page }) => {
  await page.goto('/?hoje=2027-03-02#despesas')
  await addExpense(page, 'Conta da casa', { Nome: 'Internet', 'Dia do vencimento': '10', 'Valor de todo mês (opcional)': '100', 'Mês do primeiro vencimento': '2027-01' })
  await page.getByRole('link', { name: /Internet/ }).click()
  await page.getByRole('button', { name: 'Editar, encerrar ou excluir' }).click()
  await fill(page, { 'Valor de todo mês (opcional)': '120' })
  await expect(page.getByLabel('O novo valor vale a partir de')).toHaveValue('2027-03')
  await save(page)

  // 2 meses a 100 + 10 meses a 120
  await nav(page, 'Ano')
  await page.getByRole('button', { name: 'Ver tabela' }).click()
  await expect(page.getByRole('row', { name: /^Despesas/ })).toContainText('1.400,00')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await nav(page, 'Mês')
  await page.getByRole('button', { name: 'Pagar Internet' }).click()
  await expect(row(page, 'Internet')).toContainText('em 02/03')
  await nav(page, 'Despesas')
  await page.getByRole('link', { name: /Internet/ }).click()
  await page.getByRole('button', { name: 'Editar, encerrar ou excluir' }).click()
  await page.getByRole('button', { name: 'Excluir', exact: true }).click()
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page.getByRole('alert')).toContainText('Encerre em vez de excluir')
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  await page.getByRole('button', { name: 'Confirmar encerramento' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // O botão voltar do aparelho sai do detalhe para a lista.
  await page.goBack()
  await expect(page.getByRole('link', { name: /Internet/ })).toContainText('até março de 2027')

  await page.getByRole('link', { name: 'Ajustes' }).filter({ visible: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar CSV' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('despesas-2027.csv')
  const lines = readFileSync(await file.path(), 'utf8').trim().split('\r\n')
  expect(lines).toHaveLength(4)
  expect(lines[3]).toBe('03/2027;Saída;Internet;Conta da casa;Família;10/03/2027;120,00;120,00;02/03/2027;Pago;Bruno;')
})

test('abre um mês a partir do resumo do ano', async ({ page }) => {
  await page.goto(`${EXAMPLE}#ano`)
  await page.getByRole('button', { name: /^fevereiro: renda R\$ 11\.050,00, despesas R\$ 8\.893,19/ }).click()
  await expect(page.getByRole('heading', { name: 'Mês', exact: true })).toBeVisible()
  await expect(fact(page, 'Total do mês')).toHaveText('R$ 8.893,19')
})

test('avisa quando fica sem internet e quando volta', async ({ page, context }) => {
  await page.goto(EXAMPLE)
  await context.setOffline(true)
  await expect(page.getByRole('alert').filter({ hasText: 'Sem internet' })).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Sem internet')).toHaveCount(0)
})
