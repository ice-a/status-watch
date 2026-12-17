import { db } from '../utils/db'
import { requireAdmin } from '../utils/auth'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const database = await db()
  const events = await database.collection('events').find({}, { projection: { _id: 0 } }).sort({ created_at: -1 }).limit(50).toArray()
  const ids = [...new Set(events.map(item => item.monitor_id))]
  const monitors = await database.collection('monitors').find({ id: { $in: ids } }, { projection: { _id: 0, id: 1, name: 1, url: 1 } }).toArray()
  const byId = new Map(monitors.map(monitor => [monitor.id, monitor]))
  return events.map(item => ({ ...item, name: byId.get(item.monitor_id)?.name || '已删除的站点', url: byId.get(item.monitor_id)?.url || '' }))
})
