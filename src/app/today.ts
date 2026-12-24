import { isDemo } from '../data/api'
import { demoToday } from '../data/demo'
import { toIsoDate, type IsoDate } from '../domain/month'

export function todayIso(): IsoDate {
  return (isDemo && demoToday()) || toIsoDate(new Date())
}
