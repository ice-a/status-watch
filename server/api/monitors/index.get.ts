import { db } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  return (await db()).collection('monitors').find({}, { projection: { _id: 0 } }).sort({ created_at: -1 }).toArray()
})
