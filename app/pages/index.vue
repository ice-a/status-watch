<script setup lang="ts">
import { Activity, ArrowDownRight, ArrowUpRight, Bell, Check, ChevronDown, Clock3, ExternalLink, Globe2, LoaderCircle, LockKeyhole, Menu, MoreHorizontal, Pause, Play, Plus, Radio, RefreshCw, Search, Settings2, ShieldCheck, Trash2, X, Zap } from 'lucide-vue-next'

type Monitor = { id:string; name:string; url:string; interval_seconds:number; timeout_seconds:number; expected_status:number; keyword:string|null; enabled:number; status:'pending'|'up'|'down'; last_status_code:number|null; last_latency_ms:number|null; last_checked_at:string|null; last_error:string|null; created_at:string }
type EventItem = { id:number; monitor_id:string; name:string; url:string; type:string; message:string; created_at:string }
type CheckPoint = { status:string; latency_ms:number; checked_at:string }
const token = ref('')
const tokenReady = ref(false)
const unlocked = ref(false)
const monitors = ref<Monitor[]>([])
const events = ref<EventItem[]>([])
const histories = ref<Record<string, CheckPoint[]>>({})
const loading = ref(false)
const busy = ref('')
const notice = ref('')
const noticeKind = ref<'ok'|'error'>('ok')
const query = ref('')
const filter = ref('all')
const modal = ref<'add'|'settings'|null>(null)
const settings = reactive({ webhook_url:'', webhook_token:'', webhook_token_set:false, notify_down:true, notify_recovery:true })
const form = reactive({ name:'', url:'', interval_seconds:900, timeout_seconds:10, expected_status:200, keyword:'' })
let poller: ReturnType<typeof setInterval> | undefined
const headers = computed(() => ({ Authorization: `Bearer ${token.value}` }))
const filtered = computed(() => monitors.value.filter(m => { const q = query.value.trim().toLowerCase(); const matches = !q || m.name.toLowerCase().includes(q) || m.url.toLowerCase().includes(q); return matches && (filter.value === 'all' || m.status === filter.value || (filter.value === 'paused' && !m.enabled)) }))
const upCount = computed(() => monitors.value.filter(m => m.status === 'up' && m.enabled).length)
const downCount = computed(() => monitors.value.filter(m => m.status === 'down' && m.enabled).length)
const avgLatency = computed(() => { const values = monitors.value.filter(m => m.enabled && m.last_latency_ms != null).map(m => m.last_latency_ms!); return values.length ? Math.round(values.reduce((a,b) => a+b,0) / values.length) : 0 })
const uptime = computed(() => { const total=upCount.value+downCount.value; return total ? Math.round(upCount.value/total*1000)/10 : 100 })
function flash(message:string, kind:'ok'|'error'='ok') { notice.value=message; noticeKind.value=kind; setTimeout(()=>notice.value='',3200) }
async function api<T>(path:string, options:Record<string,any>={}) { return await $fetch<T>(path,{ ...options, headers:{ ...headers.value, ...(options.headers||{}) } }) }
async function refresh(showLoading=false) {
  if(showLoading) loading.value=true
  try {
    const [sites, recent] = await Promise.all([api<Monitor[]>('/api/monitors'),api<EventItem[]>('/api/events')])
    monitors.value=sites; events.value=recent; unlocked.value=true
    await Promise.all(sites.map(async m=>{ try { histories.value[m.id]=await api<CheckPoint[]>(`/api/monitors/${m.id}/history`) } catch {} }))
  } catch (error:any) { if(error?.statusCode===401 || error?.statusCode===503) unlocked.value=false; else flash(error?.data?.statusMessage||'刷新失败', 'error') }
  finally { loading.value=false; tokenReady.value=true }
}
async function unlock() { localStorage.setItem('status-watch-token',token.value); await refresh(true); if(unlocked.value) flash('已连接到监控服务') }
function logout() { localStorage.removeItem('status-watch-token'); token.value=''; unlocked.value=false }
async function addMonitor() {
  busy.value='add'
  try { await api('/api/monitors',{method:'POST',body:form}); modal.value=null; Object.assign(form,{name:'',url:'',interval_seconds:900,timeout_seconds:10,expected_status:200,keyword:''}); flash('监控站点已添加'); await refresh() }
  catch(error:any) { flash(error?.data?.statusMessage||'添加失败','error') } finally { busy.value='' }
}
async function toggle(m:Monitor) { busy.value=m.id; try { await api(`/api/monitors/${m.id}`,{method:'PATCH',body:{enabled:!m.enabled}}); await refresh() } catch(error:any) { flash(error?.data?.statusMessage||'更新失败','error') } finally { busy.value='' } }
async function checkNow(m:Monitor) { busy.value=`check-${m.id}`; try { await api(`/api/monitors/${m.id}/check`,{method:'POST'}); await refresh(); flash('检查已完成') } catch(error:any) { flash(error?.data?.statusMessage||'检查失败','error') } finally { busy.value='' } }
async function removeMonitor(m:Monitor) { if(!confirm(`删除「${m.name}」及其检查历史？`)) return; busy.value=m.id; try { await api(`/api/monitors/${m.id}`,{method:'DELETE'}); flash('监控项已删除'); await refresh() } catch(error:any) { flash(error?.data?.statusMessage||'删除失败','error') } finally { busy.value='' } }
async function loadSettings() { try { Object.assign(settings,await api('/api/settings')) } catch(error:any) { flash(error?.data?.statusMessage||'读取通知设置失败','error') } }
async function saveSettings() { busy.value='settings'; try { await api('/api/settings',{method:'PUT',body:settings}); flash('通知设置已保存'); modal.value=null } catch(error:any) { flash(error?.data?.statusMessage||'保存失败','error') } finally { busy.value='' } }
async function testNotification() { busy.value='test'; try { await api('/api/settings/test',{method:'POST'}); flash('测试通知已发送') } catch(error:any) { flash(error?.data?.statusMessage||'发送失败','error') } finally { busy.value='' } }
function timeAgo(value:string|null) { if(!value)return '等待首次检查'; const sec=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/1000)); if(sec<60)return `${sec} 秒前`; if(sec<3600)return `${Math.floor(sec/60)} 分钟前`; if(sec<86400)return `${Math.floor(sec/3600)} 小时前`; return new Date(value).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) }
function shortHost(url:string) { try{return new URL(url).hostname.replace(/^www\./,'')}catch{return url} }
function sparkline(m:Monitor) { const points=[...(histories.value[m.id]||[])].reverse(); if(points.length<2)return ''; const max=Math.max(...points.map(p=>p.latency_ms),100); return points.map((p,i)=>`${(i/(points.length-1))*100},${34-(p.latency_ms/max)*28}`).join(' ') }
function stamp(value:string) { return new Date(value).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) }
onMounted(async()=>{ token.value=localStorage.getItem('status-watch-token')||''; tokenReady.value=true; await refresh(true); poller=setInterval(()=>refresh(),15000) })
onBeforeUnmount(()=>{ if(poller)clearInterval(poller) })
</script>

<template>
  <main class="shell">
    <div v-if="!unlocked" class="lock-screen">
      <form class="lock-card" @submit.prevent="unlock">
        <div class="brand-mark"><Activity :size="20" :stroke-width="2.4" /></div>
        <p class="eyebrow">STATUS WATCH · SELF HOSTED</p>
        <h1>守住每一次在线。</h1>
        <p class="subcopy">输入管理口令，查看站点健康状态和通知记录。</p>
        <label class="field-label" for="token">管理口令</label>
        <div class="input-icon"><LockKeyhole :size="16"/><input id="token" v-model="token" type="password" placeholder="NUXT_ADMIN_TOKEN" autocomplete="current-password" /></div>
        <button class="button primary full" type="submit" :disabled="loading"><LoaderCircle v-if="loading" class="spin" :size="16"/>进入监控台 <ArrowUpRight :size="16"/></button>
        <p class="lock-foot"><ShieldCheck :size="14"/> 口令仅保存在当前浏览器</p>
      </form>
    </div>
    <template v-else>
      <aside class="sidebar">
        <a class="brand" href="#top"><span class="brand-mark"><Activity :size="19" :stroke-width="2.4" /></span><span>Status<span class="brand-light">Watch</span></span></a>
        <div class="side-label">工作区</div>
        <button class="nav-item active"><Radio :size="17"/> 站点监控 <span class="nav-count">{{ monitors.length }}</span></button>
        <button class="nav-item" @click="modal='settings';loadSettings()"><Bell :size="17"/> 通知设置</button>
        <div class="side-bottom">
          <div class="side-status"><span class="pulse-dot"></span><span><b>监控引擎运行中</b><small>每 15 秒同步状态</small></span></div>
          <button class="profile" @click="logout"><span class="avatar">SW</span><span><b>管理员</b><small>退出登录</small></span><MoreHorizontal :size="18"/></button>
        </div>
      </aside>
      <section class="workspace" id="top">
        <header class="topbar"><div class="crumb"><span>工作区</span><span class="slash">/</span><b>站点监控</b></div><div class="top-actions"><span class="live-indicator"><span></span> 实时同步</span><button class="icon-button" title="刷新" @click="refresh(true)"><RefreshCw :size="17" :class="loading?'spin':''"/></button><button class="icon-button settings-mobile" title="通知设置" @click="modal='settings';loadSettings()"><Settings2 :size="17"/></button></div></header>
        <div class="content">
          <div class="page-heading"><div><div class="eyebrow">OVERVIEW <span class="eyebrow-rule"></span> {{ new Date().toLocaleDateString('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'long'}) }}</div><h1>监控总览<span class="heading-period">.</span></h1><p>所有站点的实时健康状态，一眼掌握。</p></div><button class="button primary add-button" @click="modal='add'"><Plus :size="17"/> 添加监控</button></div>
          <div class="metrics">
            <article class="metric-card uptime-card"><div class="metric-head"><span>在线率</span><span class="metric-icon mint"><Activity :size="17"/></span></div><div class="metric-value">{{ uptime }}<small>%</small></div><div class="metric-foot"><span class="metric-good"><ArrowUpRight :size="14"/> 实时状态</span><span>当前监控站点</span></div><div class="metric-gauge"><span :style="{width:`${uptime}%`}"></span></div></article>
            <article class="metric-card"><div class="metric-head"><span>正常运行</span><span class="metric-icon mint"><Check :size="17"/></span></div><div class="metric-value">{{ String(upCount).padStart(2,'0') }}<small class="metric-unit">个站点</small></div><div class="metric-foot"><span class="status-mini up-mini"></span><span>所有服务响应正常</span></div></article>
            <article class="metric-card"><div class="metric-head"><span>异常站点</span><span class="metric-icon coral"><ArrowDownRight :size="17"/></span></div><div class="metric-value" :class="downCount?'value-down':''">{{ String(downCount).padStart(2,'0') }}<small class="metric-unit">个站点</small></div><div class="metric-foot"><span :class="downCount?'metric-alert':'metric-good'">{{ downCount ? '需要关注' : '暂无故障' }}</span><span>故障自动通知</span></div></article>
            <article class="metric-card"><div class="metric-head"><span>平均响应</span><span class="metric-icon blue"><Zap :size="17"/></span></div><div class="metric-value">{{ avgLatency }}<small>ms</small></div><div class="metric-foot"><span class="latency-bars"><i></i><i></i><i></i><i></i><i></i></span><span>最近一次检查</span></div></article>
          </div>
          <div class="section-row"><div><div class="section-title">监控站点 <span class="count-pill">{{ monitors.length }}</span></div><p class="section-subtitle">状态变化时自动发送故障与恢复通知</p></div><div class="list-tools"><div class="search-box"><Search :size="15"/><input v-model="query" placeholder="搜索站点" /></div><label class="filter-box"><select v-model="filter"><option value="all">全部状态</option><option value="up">运行正常</option><option value="down">异常</option><option value="paused">已暂停</option></select><ChevronDown :size="14"/></label></div></div>
          <div v-if="!filtered.length" class="empty-state"><div class="empty-orbit"><Globe2 :size="25"/></div><h3>{{ monitors.length?'没有找到匹配站点':'先添加第一个监控站点' }}</h3><p>{{ monitors.length?'试试其他名称或调整筛选条件。':'我们会按设定间隔检查网站，并在状态变化时通知你。' }}</p><button v-if="!monitors.length" class="button primary" @click="modal='add'"><Plus :size="16"/> 添加监控</button></div>
          <div v-else class="monitor-list">
            <article v-for="m in filtered" :key="m.id" class="monitor-card" :class="{'is-down':m.status==='down','is-paused':!m.enabled}">
              <div class="site-identity"><span class="site-icon" :class="m.status"><Globe2 :size="19"/></span><div class="site-info"><div class="site-name-row"><h3>{{ m.name }}</h3><span class="state-pill" :class="m.enabled?m.status:'paused'"><i></i>{{ !m.enabled?'已暂停':m.status==='up'?'运行正常':m.status==='down'?'服务异常':'检查中' }}</span></div><a :href="m.url" target="_blank" rel="noreferrer">{{ shortHost(m.url) }} <ExternalLink :size="12"/></a></div></div>
              <div class="spark-wrap"><div class="spark-label">响应趋势 <span v-if="m.last_latency_ms!==null">{{ m.last_latency_ms }} ms</span></div><svg viewBox="0 0 100 36" preserveAspectRatio="none" class="spark"><polyline v-if="sparkline(m)" :points="sparkline(m)" fill="none" :class="m.status"/><path v-if="sparkline(m)" :d="`M ${sparkline(m).replaceAll(' ', ' L ')} L 100 36 L 0 36 Z`" :class="`spark-fill ${m.status}`"/></svg></div>
              <div class="site-facts"><div><span class="fact-label">HTTP 状态</span><b :class="m.status==='down'?'text-down':''">{{ m.last_status_code||'—' }}</b></div><div><span class="fact-label">检查间隔</span><b>{{ m.interval_seconds }}<small> 秒</small></b></div><div><span class="fact-label">最近检查</span><b class="checked-time">{{ timeAgo(m.last_checked_at) }}</b></div></div>
              <div class="monitor-actions"><button class="icon-button small" title="立即检查" :disabled="busy===`check-${m.id}`" @click="checkNow(m)"><LoaderCircle v-if="busy===`check-${m.id}`" class="spin" :size="15"/><RefreshCw v-else :size="15"/></button><button class="icon-button small" :title="m.enabled?'暂停监控':'恢复监控'" @click="toggle(m)"><Pause v-if="m.enabled" :size="15"/><Play v-else :size="15"/></button><button class="icon-button small danger-hover" title="删除监控" @click="removeMonitor(m)"><Trash2 :size="15"/></button></div>
              <div v-if="m.status==='down'&&m.last_error" class="error-strip"><span class="error-mark">!</span><span>{{ m.last_error }}</span><span class="error-code">{{ m.last_status_code?'HTTP '+m.last_status_code:'连接失败' }}</span></div>
            </article>
          </div>
          <div class="bottom-grid">
            <section class="activity-panel"><div class="panel-heading"><div><h2>状态动态</h2><p>最近的故障与恢复记录</p></div><span class="live-tag"><span></span> LIVE</span></div><div v-if="!events.length" class="activity-empty"><span class="activity-empty-icon"><ShieldCheck :size="18"/></span><p>一切平稳，状态变化会显示在这里。</p></div><div v-else class="activity-feed"><div v-for="e in events.slice(0,5)" :key="e.id" class="activity-item"><span class="activity-dot" :class="e.type"><ArrowUpRight v-if="e.type==='recovery'" :size="13"/><ArrowDownRight v-else :size="13"/></span><div class="activity-copy"><b>{{ e.name }} <span>{{ e.type==='recovery'?'已恢复正常':'出现异常' }}</span></b><p>{{ e.message }}</p></div><time>{{ stamp(e.created_at) }}</time></div></div></section>
            <aside class="notice-panel"><div class="notice-art"><span class="notice-ring ring-a"></span><span class="notice-ring ring-b"></span><span class="notice-core"><Bell :size="20"/></span><span class="notice-star star-a">✳</span><span class="notice-star star-b">✦</span></div><div class="notice-copy"><span class="eyebrow">ALWAYS IN THE LOOP</span><h2>变化发生，<br/>第一时间知道。</h2><p>站点异常或恢复时，推送会自动送达你的 Webhook。</p><button class="text-button" @click="modal='settings';loadSettings()">配置通知 <ArrowUpRight :size="15"/></button></div></aside>
          </div>
          <footer class="footer"><span><span class="footer-mark">SW</span> Status Watch</span><span>轻量、自托管的站点监控</span><span>自动检查 · 安心运行</span></footer>
        </div>
      </section>
    </template>
    <Transition name="fade"><div v-if="notice" class="toast" :class="noticeKind"><Check v-if="noticeKind==='ok'" :size="16"/><X v-else :size="16"/>{{ notice }}</div></Transition>
    <Transition name="fade"><div v-if="modal" class="modal-backdrop" @click.self="modal=null"><section class="modal-card"><header class="modal-header"><div><span class="eyebrow">{{ modal==='add'?'NEW MONITOR':'DELIVERY CHANNEL' }}</span><h2>{{ modal==='add'?'添加监控站点':'通知设置' }}</h2></div><button class="icon-button" title="关闭" @click="modal=null"><X :size="18"/></button></header>
        <form v-if="modal==='add'" class="modal-form" @submit.prevent="addMonitor"><label>站点名称<input v-model="form.name" required maxlength="80" placeholder="例如：官网" /></label><label>监控地址<input v-model="form.url" type="url" required placeholder="https://example.com" /></label><div class="form-row"><label>检查间隔<select v-model.number="form.interval_seconds"><option :value="900">15 分钟</option><option :value="1800">30 分钟</option><option :value="3600">1 小时</option><option :value="21600">6 小时</option><option :value="86400">24 小时</option></select></label><label>超时时间<select v-model.number="form.timeout_seconds"><option :value="5">5 秒</option><option :value="10">10 秒</option><option :value="20">20 秒</option><option :value="30">30 秒</option></select></label></div><div class="form-row"><label>期望 HTTP 状态<input v-model.number="form.expected_status" type="number" min="100" max="599" /></label><label>响应关键词 <small>可选</small><input v-model="form.keyword" placeholder="例如：Welcome" /></label></div><div class="form-hint"><ShieldCheck :size="15"/> 免费版计划每 15 分钟运行，实际触发时间可能延后最多 15 分钟。</div><button class="button primary full" :disabled="busy==='add'"><LoaderCircle v-if="busy==='add'" class="spin" :size="16"/><ArrowUpRight v-else :size="16"/><span>开始监控</span></button></form>
        <div v-else class="modal-form"><label>Webhook 地址<input v-model="settings.webhook_url" type="url" placeholder="https://your-webhook-endpoint" /></label><label>Bearer Token <small>可选，留空保留当前 Token</small><input v-model="settings.webhook_token" type="password" :placeholder="settings.webhook_token_set?'已设置，留空则不变':'无需鉴权则留空'" autocomplete="new-password" /></label><div class="check-options"><label class="check-option"><input v-model="settings.notify_down" type="checkbox"/><span><b>站点异常时通知</b><small>HTTP 状态异常、超时或关键词缺失</small></span></label><label class="check-option"><input v-model="settings.notify_recovery" type="checkbox"/><span><b>站点恢复时通知</b><small>站点从异常恢复到正常状态</small></span></label></div><div class="payload-note"><code>POST · application/json</code><span>字段：title、status、monitor、url、detail、time、text</span></div><div class="form-actions"><button class="button secondary" type="button" :disabled="busy==='test'" @click="testNotification"><LoaderCircle v-if="busy==='test'" class="spin" :size="15"/><Bell v-else :size="15"/><span>发送测试</span></button><button class="button primary" :disabled="busy==='settings'" @click="saveSettings">保存设置 <Check :size="16"/></button></div></div>
      </section></div></Transition>
  </main>
</template>
