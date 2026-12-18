import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { addMonitor } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  url: z.string().url().refine(value => ['http:', 'https:'].includes(new URL(value).protocol), '仅支持 HTTP 或 HTTPS'),
  interval_seconds: z.coerce.number().int().min(900).max(86400).default(900),
  timeout_seconds: z.coerce.number().int().min(2).max(60).default(10),
  expected_status: z.coerce.number().int().min(100).max(599).default(200),
  keyword: z.string().trim().max(160).optional().default(''),
})

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const input = schema.safeParse(await readBody(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: input.error.issues[0]?.message || '表单无效' })
  const value = input.data
  const id = randomUUID()
  addMonitor({ id, ...value, keyword: value.keyword || null })
  return { id }
})
