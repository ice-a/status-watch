import { getMonitor } from '../../../utils/db'
import { requireAdmin } from '../../../utils/auth'
import { checkMonitor } from '../../../utils/check'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const monitor = getMonitor(getRouterParam(event, 'id')!)
  if (!monitor) throw createError({ statusCode: 404, statusMessage: '监控项不存在' })
  return checkMonitor(monitor)
})
