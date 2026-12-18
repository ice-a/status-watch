import { deleteMonitor } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  if (!deleteMonitor(getRouterParam(event, 'id')!)) throw createError({ statusCode: 404, statusMessage: '监控项不存在' })
  return { ok: true }
})
