import type { H3Event } from 'h3'

export function requireAdmin(event: H3Event) {
  const config = useRuntimeConfig(event)
  const expected = String(config.adminToken || '')
  if (!expected && process.env.NODE_ENV !== 'production') return
  if (!expected) throw createError({ statusCode: 503, statusMessage: '请先配置 NUXT_ADMIN_TOKEN' })
  const supplied = getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  if (!supplied || supplied !== expected) throw createError({ statusCode: 401, statusMessage: '管理口令无效' })
}
