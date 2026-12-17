import { db } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const database = await db()
  const id = getRouterParam(event, 'id')
  const result = await database.collection('monitors').deleteOne({ id })
  if (!result.deletedCount) throw createError({ statusCode: 404, statusMessage: '监控项不存在' })
  await Promise.all([database.collection('checks').deleteMany({ monitor_id: id }), database.collection('events').deleteMany({ monitor_id: id })])
  return { ok: true }
})
