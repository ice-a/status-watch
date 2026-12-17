import { getSettings } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const settings = await getSettings()
  return { webhook_url: settings.webhook_url || '', webhook_token_set: Boolean(settings.webhook_token), notify_down: settings.notify_down !== 'false', notify_recovery: settings.notify_recovery !== 'false' }
})
