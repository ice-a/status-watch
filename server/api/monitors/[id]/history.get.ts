import { db } from '../../../utils/db'
import { requireAdmin } from '../../../utils/auth'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  return (await db()).collection('checks').find({ monitor_id: getRouterParam(event, 'id') }, { projection: { _id: 0, status: 1, latency_ms: 1, checked_at: 1 } }).sort({ checked_at: -1 }).limit(24).toArray()
})
