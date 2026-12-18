import { getEnabledMonitors } from '../utils/db'
import { checkMonitor } from '../utils/check'

export default defineNitroPlugin((nitroApp) => {
  if (process.env.STATUS_WATCH_DISABLE_SCHEDULER === 'true') return
  const timerKey = '__statusWatchTimer'
  const globalState = globalThis as typeof globalThis & { [timerKey]?: ReturnType<typeof setInterval>; __statusWatchBusy?: boolean }
  if (globalState[timerKey]) return
  const runDueChecks = async () => {
    if (globalState.__statusWatchBusy) return
    globalState.__statusWatchBusy = true
    try {
      const monitors = getEnabledMonitors()
      const now = Date.now()
      await Promise.allSettled(monitors.filter(monitor => !monitor.last_checked_at || now - new Date(monitor.last_checked_at).getTime() >= monitor.interval_seconds * 1000).map(monitor => checkMonitor(monitor)))
    } catch (error) { console.error('[status-watch] scheduler failed:', error) }
    finally { globalState.__statusWatchBusy = false }
  }
  const timer = setInterval(runDueChecks, 5000)
  timer.unref?.()
  globalState[timerKey] = timer
  nitroApp.hooks.hook('close', () => clearInterval(timer))
  void runDueChecks()
})
