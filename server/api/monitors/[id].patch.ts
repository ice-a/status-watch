import { z } from 'zod'
import { setMonitorEnabled } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'

const schema = z.object({ enabled: z.coerce.boolean().optional() })
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const input = schema.safeParse(await readBody(event))
  if (!input.success || input.data.enabled === undefined) throw createError({ statusCode: 400, statusMessage: '无效的更新内容' })
  if (!setMonitorEnabled(getRouterParam(event, 'id')!, input.data.enabled)) throw createError({ statusCode: 404, statusMessage: '监控项不存在' })
  return { ok: true }
})
