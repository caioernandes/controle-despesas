import { expect, test, type Page } from '@playwright/test'

async function addExpense(page: Page, kind: string, fields: Record<string, string>) {
  await page.getByRole('button', { name: 'Nova despesa' }).click()
  await page.getByLabel('Tipo').selectOption({ label: kind })
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label, { exact: true }).fill(value)
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('cadastra, paga, desfaz, paga em parte e confere o ano', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2027-01-25T12:00:00'))
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Janeiro de 2027' })).toBeVisible()
  await page.getByRole('link', { name: 'Cadastrar despesas' }).click()
  await addExpense(page, 'Cartão', { Nome: 'Cartão Azul', 'Dia do vencimento': '10' })
  await addExpense(page, 'Conta da casa', { Nome: 'Internet', 'Dia do vencimento': '28', 'Valor de todo mês (opcional)': '150' })
  await addExpense(page, 'Financiamento', { Nome: 'Carro', 'Dia do vencimento': '20', 'Valor da parcela': '1.000,50', 'Parcela do primeiro mês': '15', 'Total de parcelas': '48' })
  await addExpense(page, 'Mensalidade escolar', { Nome: 'Escola', 'Dia do vencimento': '5', 'Aluno ou escola': 'Aluno Teste', 'Valor de todo mês (opcional)': '500', 'Último mês (opcional)': '2027-12' })
  await expect(page.getByText('0 parcelas pagas no app · faltam 34')).toBeVisible()
  await page.screenshot({ path: info.outputPath('despesas.png'), fullPage: true })

  await page.getByRole('link', { name: 'Mês', exact: true }).click()
  const summary = page.getByRole('region', { name: 'Resumo do mês' })
  await expect(summary).toContainText('R$ 1.650,50')
  await expect(summary).toContainText('1 despesa ainda está sem valor')
  await expect(page.getByText('Parcela 15 de 48')).toBeVisible()
  await expect(page.getByText('Sem valor · Vencida')).toBeVisible()

  await page.getByRole('button', { name: 'Pagar Internet' }).click()
  await expect(page.getByText('em 25/01/2027')).toBeVisible()
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByRole('button', { name: 'Pagar Internet' })).toBeVisible()
  await page.getByRole('button', { name: 'Pagar Internet' }).click()

  await page.getByRole('button', { name: 'Informar valor de Cartão Azul' }).click()
  await page.getByLabel('Valor do mês').fill('12.5')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('alert')).toContainText('Não entendi')
  await page.getByLabel('Valor do mês').fill('2.000,00')
  await page.getByLabel('Valor já pago').fill('500')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('faltam R$ 1.500,00')).toBeVisible()
  await expect(summary).toContainText('R$ 3.650,50')
  await expect(summary).toContainText('R$ 3.000,50')
  await page.screenshot({ path: info.outputPath('mes.png'), fullPage: true })

  await page.getByRole('link', { name: 'Ano', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Internet, Janeiro de 2027: R$ 150,00, Pago' })).toBeVisible()
  // Cartão 2.000 + internet 1.800 + carro 12.006 + escola 6.000
  await expect(page.getByRole('row', { name: /^Total/ })).toContainText('R$ 21.806,00')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: info.outputPath('ano-escuro.png') })
})

test('muda o valor a partir de um mês, encerra e protege o que foi pago', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-03-02T12:00:00'))
  await page.goto('/#despesas')
  await addExpense(page, 'Conta da casa', { Nome: 'Internet', 'Dia do vencimento': '31', 'Valor de todo mês (opcional)': '100', 'Primeiro mês': '2027-01' })
  await page.getByRole('button', { name: /^Internet/ }).click()
  await page.getByLabel('Valor de todo mês (opcional)').fill('120')
  await expect(page.getByLabel('O novo valor vale a partir de')).toHaveValue('2027-03')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // 2 meses a 100 + 10 meses a 120
  await page.getByRole('link', { name: 'Ano', exact: true }).click()
  await expect(page.getByRole('row', { name: /^Total/ })).toContainText('R$ 1.400,00')

  await page.getByRole('link', { name: 'Mês', exact: true }).click()
  await page.getByRole('button', { name: 'Pagar Internet' }).click()
  await expect(page.getByText('em 02/03/2027')).toBeVisible()
  await page.getByRole('link', { name: 'Despesas' }).click()
  await page.getByRole('button', { name: /^Internet/ }).click()
  await page.getByRole('button', { name: 'Excluir' }).click()
  await page.getByRole('button', { name: 'Excluir definitivamente' }).click()
  await expect(page.getByRole('alert')).toContainText('Encerre em vez de excluir')
  await page.getByRole('button', { name: 'Encerrar' }).click()
  await page.getByRole('button', { name: 'Confirmar encerramento' }).click()
  await expect(page.getByText('Até março de 2027')).toBeVisible()

  await page.getByRole('link', { name: 'Ajustes' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar CSV' }).click()
  expect((await download).suggestedFilename()).toBe('despesas-2027.csv')
})
