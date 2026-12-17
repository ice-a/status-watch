import { db } from '../../../utils/db'
import { requireAdmin } from '../../../utils/auth'
import { checkMonitor } from '../../../utils/check'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const monitor = await (await db()).collection<Parameters<typeof checkMonitor>[0]>('monitors').findOne({ id: getRouterParam(event, 'id') })
  if (!monitor) throw createError({ statusCode: 404, statusMessage: '监控项不存在' })
  return checkMonitor(monitor)
})
