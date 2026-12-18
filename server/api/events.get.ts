import { getEvents } from '../utils/db'
import { requireAdmin } from '../utils/auth'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  return getEvents()
})
