import { z } from 'zod'
import { db } from '../../utils/db'
import { requireAdmin } from '../../utils/auth'

const schema = z.object({ enabled: z.coerce.boolean().optional() })
export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const input = schema.safeParse(await readBody(event))
  if (!input.success || input.data.enabled === undefined) throw createError({ statusCode: 400, statusMessage: '无效的更新内容' })
  const result = await (await db()).collection('monitors').updateOne({ id: getRouterParam(event, 'id') }, { $set: { enabled: input.data.enabled ? 1 : 0 } })
  if (!result.matchedCount) throw createError({ statusCode: 404, statusMessage: '监控项不存在' })
  return { ok: true }
})
