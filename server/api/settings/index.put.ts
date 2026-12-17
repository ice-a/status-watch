import { z } from 'zod'
import { getSettings, saveSettings } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'
const schema = z.object({ webhook_url: z.string().trim().refine(value => !value || /^https?:\/\//i.test(value), 'Webhook 地址必须以 http:// 或 https:// 开头'), webhook_token: z.string().optional(), notify_down: z.boolean(), notify_recovery: z.boolean() })
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const input = schema.safeParse(await readBody(event))
  if (!input.success) throw createError({ statusCode: 400, statusMessage: input.error.issues[0]?.message || '设置无效' })
  const previous = await getSettings()
  const { webhook_url, notify_down, notify_recovery } = input.data
  await saveSettings({ webhook_url, notify_down: String(notify_down), notify_recovery: String(notify_recovery), webhook_token: input.data.webhook_token || previous.webhook_token || '' })
  return { ok: true }
})
