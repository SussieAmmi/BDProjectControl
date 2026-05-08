export const BADGE_CLS = {
  'On Track': 'bg', 'En Progreso': 'bb', 'En Riesgo': 'ba',
  'Casi Completo': 'bg', 'Retrasado': 'br', 'En Pausa': 'bgr',
  'Completa': 'bg', 'Pendiente': 'ba', 'No Iniciada': 'bgr',
  'Vencida': 'br', 'Bloqueada': 'br',
  'Planificado': 'bgr', 'Proximo': 'ba', 'Urgente': 'br', 'Completado': 'bg',
  'Alto': 'br', 'Medio': 'ba', 'Bajo': 'bg',
  'Abierto': 'br', 'Monitoreo': 'ba', 'Cerrado': 'bg',
  'Alta': 'br', 'Media': 'ba', 'Baja': 'bg',
}

export const BAR_COLOR = {
  'On Track':     '#0d9e6e',
  'Completa':     '#0d9e6e',
  'Casi Completo':'#0d9e6e',
  'En Progreso':  '#1a56db',
  'En Riesgo':    '#d97706',
  'Pendiente':    '#d97706',
  'Retrasado':    '#dc2626',
  'Vencida':      '#dc2626',
  'Bloqueada':    '#dc2626',
}

export const bdg = v =>
  `<span class="badge ${BADGE_CLS[v] || 'bgr'}">${v}</span>`

export const fm = n =>
  n == null ? '--' : '$' + Number(n).toLocaleString('en-US')

export const fd = d => {
  if (!d) return '--'
  const p = d.split('-')
  return `${p[2]}/${p[1]}/${p[0]}`
}

export const bco = e => BAR_COLOR[e] || '#9ca3af'

export const pbar = (p, c) =>
  `<div class="prog"><div class="pf" style="width:${p}%;background:${c};"></div></div>`

export function daysLeft(deadline, estado) {
  if (estado === 'Completa') return '<span style="color:#0d9e6e;">✓ Lista</span>'
  if (!deadline) return '--'
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const d = new Date(deadline); d.setHours(0, 0, 0, 0)
  const diff = Math.round((d - today) / 86400000)
  if (diff < 0)   return `<span style="color:#dc2626;font-weight:600;">${Math.abs(diff)}d vencida</span>`
  if (diff === 0)  return `<span style="color:#d97706;font-weight:600;">Hoy</span>`
  return `<span style="color:#0d9e6e;font-weight:600;">+${diff}d</span>`
}

export function toast(msg) {
  const t = document.getElementById('toast')
  t.textContent = msg
  t.classList.add('show')
  setTimeout(() => t.classList.remove('show'), 2600)
}

// ─── SYNC INDICATOR ──────────────────────────────────────────────────────────
export function setSyncing() {
  document.getElementById('sync-dot').className = 'sync-dot syncing'
  document.getElementById('sync-label').textContent = 'Guardando...'
}
export function setSyncOk() {
  document.getElementById('sync-dot').className = 'sync-dot ok'
  document.getElementById('sync-label').textContent = 'Guardado'
  setTimeout(() => (document.getElementById('sync-label').textContent = ''), 2000)
}
export function setSyncErr() {
  document.getElementById('sync-dot').className = 'sync-dot error'
  document.getElementById('sync-label').textContent = 'Error al guardar'
}

// ─── MODAL ───────────────────────────────────────────────────────────────────
export const openModal  = id => document.getElementById(id).classList.add('open')
export const closeModal = id => document.getElementById(id).classList.remove('open')

export function initModals() {
  document.querySelectorAll('.modal-ov').forEach(m =>
    m.addEventListener('click', e => { if (e.target === m) m.classList.remove('open') })
  )
  document.querySelectorAll('.modal-close').forEach(btn =>
    btn.addEventListener('click', () => closeModal(btn.dataset.modal))
  )
}
