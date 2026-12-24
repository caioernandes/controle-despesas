import { demoApi } from './demo'
import { supabaseApi } from './supabase'
import type { Api } from './types'

export const isDemo = import.meta.env.MODE === 'demo'
export const api: Api = isDemo ? demoApi : supabaseApi
