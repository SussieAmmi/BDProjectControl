import './style.css'
import {
  bdg, fm, fd, bco, pbar, daysLeft, toast,
  setSyncing, setSyncOk, setSyncErr,
  openModal, closeModal, initModals,
} from './helpers.js'
import {
  fetchAll, upsertProject, deleteProject,
  insertTask, updateTask, deleteTask,
  updateBudget, insertMilestone, deleteMilestone,
  insertRisk, deleteRisk,
  dbToMs, dbToRisk,
} from './db.js'

// ─── STATE ───────────────────────────────────────────────────────────────────
let DATA = { projects: [], tasks: [], milestones: [], risks: [] }

// ─── INIT ────────────────────────────────────────────────────────────────────
initModals()
wireNav()
wireButtons()
loadAll()

async function loadAll() {
  try {
    DATA = await fetchAll()
  } catch (e) {
    console.error('Error loading data:', e)
    toast('Error al conectar con la base de datos')
  }
  document.getElementById('loading').style.display = 'none'
  updSelects()
  renderDash()
}

// ─── NAV ─────────────────────────────────────────────────────────────────────
function wireNav() {
  document.querySelectorAll('.nt').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.nt').forEach(t => t.classList.remove('active'))
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'))
      tab.classList.add('active')
      const v = tab.dataset.view
      document.getElementById('view-' + v).classList.add('active')
      const renders = {
        dashboard: renderDash,
        proyectos: renderProj,
        tareas:    renderTasks,
        gantt:     renderGantt,
        budget:    renderBudget,
      }
      renders[v]?.()
    })
  })
}

// ─── SELECTS ─────────────────────────────────────────────────────────────────
function updSelects() {
  const opts = DATA.projects
    .map(p => `<option value="${p.id}">${p.id} – ${p.nombre}</option>`)
    .join('')
  ;['t-proj', 'ms-proj', 'r-proj'].forEach(id => {
    const el = document.getElementById(id)
    if (el) el.innerHTML = opts
  })
  const fp = document.getElementById('f-proj')
  if (fp) fp.innerHTML = '<option value="">Todos los proyectos</option>' + opts
}

const pname = id => DATA.projects.find(x => x.id === id)?.nombre ?? id

// ─── DASHBOARD ───────────────────────────────────────────────────────────────
function renderDash() {
  const T = DATA.tasks, P = DATA.projects
  const totB  = P.reduce((a, p) => a + (p.budget || 0), 0)
  const totC  = P.reduce((a, p) => a + (p.comprometido || 0), 0)
  const venc  = T.filter(t => t.estado === 'Vencida').length
  const comp  = T.filter(t => t.estado === 'Completa').length
  const ontr  = P.filter(p => ['On Track', 'En Progreso', 'Casi Completo'].includes(p.estado)).length
  const riesg = P.filter(p => ['En Riesgo', 'Retrasado'].includes(p.estado)).length

  document.getElementById('d-metrics').innerHTML = [
    ['Proyectos Activos', P.length, `<span class="dot" style="background:#0d9e6e"></span>${ontr} on track`],
    ['Tareas Totales',    T.length, `<span class="dot" style="background:#dc2626"></span>${venc} vencidas`],
    ['Completadas',       comp,     `${T.length ? Math.round(comp / T.length * 100) : 0}% del total`],
    ['Budget Total',      `<span style="font-size:18px;">${fm(totB)}</span>`, `<span class="dot" style="background:#d97706"></span>${totB ? Math.round(totC / totB * 100) : 0}% comprometido`],
    ['En Riesgo',         `<span style="color:#d97706;">${riesg}</span>`, 'proyectos requieren atención'],
  ].map(([l, v, s]) =>
    `<div class="metric"><div class="ml">${l}</div><div class="mv">${v}</div><div class="ms2">${s}</div></div>`
  ).join('')

  // Portfolio
  document.getElementById('d-portfolio').innerHTML = P.length
    ? P.map(p => `
        <div style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span class="ptag">${p.id}</span>
              <span style="font-size:13px;font-weight:500;">${p.nombre}</span>
            </div>
            <div style="display:flex;align-items:center;gap:7px;">
              ${bdg(p.estado)}
              <span style="font-size:13px;font-weight:600;">${p.avance}%</span>
            </div>
          </div>
          ${pbar(p.avance, bco(p.estado))}
          <div style="font-size:11px;color:#6b7280;margin-top:3px;">PM: ${p.pm} · ${fd(p.deadline)}</div>
        </div>`).join('')
    : '<div style="text-align:center;padding:20px;color:#6b7280;">Sin proyectos</div>'

  // Milestones
  const ms = [...DATA.milestones].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const msEl = document.getElementById('d-milestones')
  msEl.innerHTML = ms.length
    ? ms.map(m => `
        <div class="ir">
          ${bdg(m.estado)}
          <div style="flex:1;">
            <div style="font-weight:500;">${m.desc}</div>
            <div style="font-size:11px;color:#6b7280;">${pname(m.projId)} · ${fd(m.fecha)} · ${m.responsable}</div>
          </div>
          <button class="ico" data-del-ms="${m.id}">✕</button>
        </div>`).join('')
    : '<div style="text-align:center;padding:20px;color:#6b7280;font-size:13px;">Sin milestones</div>'

  msEl.addEventListener('click', async e => {
    const btn = e.target.closest('[data-del-ms]')
    if (!btn) return
    setSyncing()
    try {
      await deleteMilestone(+btn.dataset.delMs)
      DATA.milestones = DATA.milestones.filter(x => x.id !== +btn.dataset.delMs)
      setSyncOk(); renderDash(); toast('Milestone eliminado')
    } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
  })

  // Risks
  const RISK_ORDER = { Alto: 0, Medio: 1, Bajo: 2 }
  const rs = [...DATA.risks].sort((a, b) => (RISK_ORDER[a.nivel] ?? 1) - (RISK_ORDER[b.nivel] ?? 1))
  const rsEl = document.getElementById('d-risks')
  rsEl.innerHTML = rs.length
    ? rs.map(r => `
        <div class="ir">
          ${bdg(r.nivel)}
          <div style="flex:1;">
            <div style="font-weight:500;">${r.desc}</div>
            <div style="font-size:11px;color:#6b7280;">${pname(r.projId)} · Owner: ${r.owner}</div>
          </div>
          ${bdg(r.estado)}
          <button class="ico" data-del-risk="${r.id}">✕</button>
        </div>`).join('')
    : '<div style="text-align:center;padding:20px;color:#6b7280;font-size:13px;">Sin riesgos</div>'

  rsEl.addEventListener('click', async e => {
    const btn = e.target.closest('[data-del-risk]')
    if (!btn) return
    setSyncing()
    try {
      await deleteRisk(+btn.dataset.delRisk)
      DATA.risks = DATA.risks.filter(x => x.id !== +btn.dataset.delRisk)
      setSyncOk(); renderDash(); toast('Riesgo eliminado')
    } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
  })

  // Team Workload
  const people = {}
  DATA.tasks.forEach(t => {
    if (!t.responsable) return
    if (!people[t.responsable]) people[t.responsable] = { a: 0, c: 0, ps: new Set() }
    if (t.estado === 'Completa') people[t.responsable].c++
    else people[t.responsable].a++
    people[t.responsable].ps.add(t.projId)
  })
  const COLORS = ['#CECBF6', '#9FE1CB', '#F5C4B3', '#B5D4F4', '#C0DD97', '#FAC775', '#F4C0D1']
  let ci = 0
  document.getElementById('d-team').innerHTML = Object.entries(people).length
    ? Object.entries(people).map(([nm, d]) => {
        const col = COLORS[ci++ % COLORS.length]
        const ini = nm.split(' ').map(x => x[0]).join('').substring(0, 2).toUpperCase()
        return `
          <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #e5e7eb;">
            <div style="width:34px;height:34px;border-radius:50%;background:${col};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:600;flex-shrink:0;">${ini}</div>
            <div style="flex:1;">
              <div style="font-size:13px;font-weight:500;">${nm}</div>
              <div style="font-size:11px;color:#6b7280;">${d.a} activas · ${d.c} completas · ${d.ps.size} proyecto(s)</div>
            </div>
          </div>`
      }).join('')
    : '<div style="text-align:center;padding:20px;color:#6b7280;font-size:13px;">Sin datos</div>'
}

// ─── PROYECTOS ────────────────────────────────────────────────────────────────
function renderProj() {
  const tb = document.getElementById('proj-tbody')
  tb.innerHTML = DATA.projects.length
    ? DATA.projects.map(p => `
        <tr>
          <td><span class="ptag">${p.id}</span></td>
          <td><strong>${p.nombre}</strong>${p.workroom ? `<div style="font-size:11px;color:#6b7280;">${p.workroom}</div>` : ''}</td>
          <td>${p.pm}</td>
          <td style="font-size:12px;">${p.equipos}</td>
          <td>${fd(p.inicio)}</td>
          <td>${fd(p.deadline)}</td>
          <td><div style="display:flex;align-items:center;gap:6px;">${pbar(p.avance, bco(p.estado))}<span style="font-size:12px;font-weight:600;">${p.avance}%</span></div></td>
          <td>${bdg(p.estado)}</td>
          <td>${bdg(p.prioridad)}</td>
          <td>${fm(p.budget)}</td>
          <td style="white-space:nowrap;">
            <button class="ico" data-edit-proj="${p.id}" title="Editar">✏</button>
            <button class="ico" data-del-proj="${p.id}" title="Eliminar" style="margin-left:4px;">🗑</button>
          </td>
        </tr>`).join('')
    : '<tr><td colspan="11" style="text-align:center;padding:40px;color:#6b7280;">Sin proyectos. Agrega el primero.</td></tr>'

  tb.addEventListener('click', async e => {
    const ep = e.target.closest('[data-edit-proj]')
    const dp = e.target.closest('[data-del-proj]')
    if (ep) editProj(ep.dataset.editProj)
    if (dp) {
      if (!confirm('¿Eliminar este proyecto y todas sus tareas?')) return
      setSyncing()
      try {
        await deleteProject(dp.dataset.delProj)
        DATA.projects = DATA.projects.filter(x => x.id !== dp.dataset.delProj)
        DATA.tasks    = DATA.tasks.filter(x => x.projId !== dp.dataset.delProj)
        setSyncOk(); renderProj(); updSelects(); toast('Proyecto eliminado')
      } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
    }
  })
}

function openProjModal() {
  document.getElementById('pe-id').value = ''
  document.getElementById('m-proj-title').textContent = 'Nuevo Proyecto'
  ;['p-id','p-nombre','p-pm','p-equipos','p-inicio','p-dl','p-hito','p-hf','p-workroom','p-notas'].forEach(f => {
    document.getElementById(f).value = ''
  })
  document.getElementById('p-avance').value = 0
  document.getElementById('p-budget').value  = ''
  document.getElementById('p-estado').value  = 'On Track'
  document.getElementById('p-prio').value    = 'Alta'
  openModal('m-proj')
}

function editProj(id) {
  const p = DATA.projects.find(x => x.id === id)
  if (!p) return
  document.getElementById('pe-id').value   = p.id
  document.getElementById('m-proj-title').textContent = 'Editar Proyecto'
  document.getElementById('p-id').value    = p.id
  document.getElementById('p-nombre').value= p.nombre
  document.getElementById('p-pm').value    = p.pm
  document.getElementById('p-equipos').value= p.equipos
  document.getElementById('p-inicio').value= p.inicio   || ''
  document.getElementById('p-dl').value    = p.deadline || ''
  document.getElementById('p-avance').value= p.avance   || 0
  document.getElementById('p-estado').value= p.estado
  document.getElementById('p-prio').value  = p.prioridad
  document.getElementById('p-hito').value  = p.hito     || ''
  document.getElementById('p-hf').value    = p.hitoFecha|| ''
  document.getElementById('p-budget').value= p.budget   || ''
  document.getElementById('p-workroom').value= p.workroom|| ''
  document.getElementById('p-notas').value = p.notas    || ''
  openModal('m-proj')
}

async function saveProj() {
  const eid = document.getElementById('pe-id').value
  const obj = {
    id:        document.getElementById('p-id').value.trim(),
    nombre:    document.getElementById('p-nombre').value.trim(),
    pm:        document.getElementById('p-pm').value.trim(),
    equipos:   document.getElementById('p-equipos').value.trim(),
    inicio:    document.getElementById('p-inicio').value,
    deadline:  document.getElementById('p-dl').value,
    avance:    parseInt(document.getElementById('p-avance').value) || 0,
    estado:    document.getElementById('p-estado').value,
    prioridad: document.getElementById('p-prio').value,
    hito:      document.getElementById('p-hito').value.trim(),
    hitoFecha: document.getElementById('p-hf').value,
    budget:    parseFloat(document.getElementById('p-budget').value) || 0,
    workroom:  document.getElementById('p-workroom').value.trim(),
    notas:     document.getElementById('p-notas').value.trim(),
    comprometido: 0,
    ejercido:     0,
  }
  if (!obj.id || !obj.nombre) { toast('ID y nombre son obligatorios'); return }
  if (!eid && DATA.projects.find(x => x.id === obj.id)) {
    toast('Ya existe un proyecto con ese ID'); return
  }
  setSyncing()
  try {
    if (eid) {
      const existing = DATA.projects.find(x => x.id === eid)
      obj.comprometido = existing?.comprometido ?? 0
      obj.ejercido     = existing?.ejercido     ?? 0
      await upsertProject(obj)
      const ix = DATA.projects.findIndex(x => x.id === eid)
      DATA.projects[ix] = obj
    } else {
      await upsertProject(obj)
      DATA.projects.push(obj)
    }
    setSyncOk()
    closeModal('m-proj'); renderProj(); updSelects(); toast('Proyecto guardado')
  } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
}

// ─── TAREAS ───────────────────────────────────────────────────────────────────
function renderTasks() {
  const fp = document.getElementById('f-proj').value
  const fs = document.getElementById('f-st').value
  let tasks = DATA.tasks
  if (fp) tasks = tasks.filter(t => t.projId === fp)
  if (fs) tasks = tasks.filter(t => t.estado  === fs)

  const tb = document.getElementById('task-tbody')
  tb.innerHTML = tasks.length
    ? tasks.map(t => {
        const p = DATA.projects.find(x => x.id === t.projId)
        return `
          <tr>
            <td><span class="ptag">${t.projId}</span><div style="font-size:11px;color:#6b7280;">${p?.nombre ?? t.projId}</div></td>
            <td><strong>${t.nombre}</strong>${t.desc ? `<div style="font-size:11px;color:#6b7280;">${t.desc}</div>` : ''}</td>
            <td>${t.responsable}</td>
            <td style="font-size:12px;">${t.equipo}</td>
            <td>${fd(t.fechaEst)}</td>
            <td>${fd(t.deadline)}</td>
            <td>${bdg(t.estado)}</td>
            <td>${bdg(t.prioridad)}</td>
            <td><div style="display:flex;align-items:center;gap:5px;">${pbar(t.avance || 0, bco(t.estado))}<span style="font-size:11px;">${t.avance}%</span></div></td>
            <td>${daysLeft(t.deadline, t.estado)}</td>
            <td style="white-space:nowrap;">
              <button class="ico" data-edit-task="${t.id}" title="Editar">✏</button>
              <button class="ico" data-del-task="${t.id}" title="Eliminar" style="margin-left:4px;">🗑</button>
            </td>
          </tr>`
      }).join('')
    : '<tr><td colspan="11" style="text-align:center;padding:40px;color:#6b7280;">Sin tareas.</td></tr>'

  tb.addEventListener('click', async e => {
    const et = e.target.closest('[data-edit-task]')
    const dt = e.target.closest('[data-del-task]')
    if (et) editTask(+et.dataset.editTask)
    if (dt) {
      if (!confirm('¿Eliminar esta tarea?')) return
      setSyncing()
      try {
        await deleteTask(+dt.dataset.delTask)
        DATA.tasks = DATA.tasks.filter(x => x.id !== +dt.dataset.delTask)
        setSyncOk(); renderTasks(); toast('Tarea eliminada')
      } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
    }
  })
}

function openTaskModal() {
  document.getElementById('te-id').value = ''
  document.getElementById('m-task-title').textContent = 'Nueva Tarea'
  ;['t-nombre','t-desc','t-resp','t-equipo','t-fest','t-dl','t-notas'].forEach(f => {
    document.getElementById(f).value = ''
  })
  document.getElementById('t-avance').value = 0
  document.getElementById('t-estado').value  = 'No Iniciada'
  document.getElementById('t-prio').value    = 'Alta'
  if (DATA.projects.length) document.getElementById('t-proj').value = DATA.projects[0].id
  openModal('m-task')
}

function editTask(id) {
  const t = DATA.tasks.find(x => x.id === id)
  if (!t) return
  document.getElementById('te-id').value    = t.id
  document.getElementById('m-task-title').textContent = 'Editar Tarea'
  document.getElementById('t-proj').value   = t.projId
  document.getElementById('t-nombre').value = t.nombre
  document.getElementById('t-desc').value   = t.desc   || ''
  document.getElementById('t-resp').value   = t.responsable
  document.getElementById('t-equipo').value = t.equipo
  document.getElementById('t-fest').value   = t.fechaEst || ''
  document.getElementById('t-dl').value     = t.deadline || ''
  document.getElementById('t-estado').value = t.estado
  document.getElementById('t-prio').value   = t.prioridad
  document.getElementById('t-avance').value = t.avance || 0
  document.getElementById('t-notas').value  = t.notas  || ''
  openModal('m-task')
}

async function saveTask() {
  const eid = document.getElementById('te-id').value
  const obj = {
    projId:      document.getElementById('t-proj').value,
    nombre:      document.getElementById('t-nombre').value.trim(),
    desc:        document.getElementById('t-desc').value.trim(),
    responsable: document.getElementById('t-resp').value.trim(),
    equipo:      document.getElementById('t-equipo').value.trim(),
    fechaEst:    document.getElementById('t-fest').value,
    deadline:    document.getElementById('t-dl').value,
    estado:      document.getElementById('t-estado').value,
    prioridad:   document.getElementById('t-prio').value,
    avance:      parseInt(document.getElementById('t-avance').value) || 0,
    notas:       document.getElementById('t-notas').value.trim(),
  }
  if (!obj.nombre) { toast('El nombre es obligatorio'); return }
  setSyncing()
  try {
    if (eid) {
      await updateTask(+eid, obj)
      const ix = DATA.tasks.findIndex(x => x.id === +eid)
      DATA.tasks[ix] = { ...obj, id: +eid }
    } else {
      const saved = await insertTask(obj)
      DATA.tasks.push(saved)
    }
    setSyncOk(); closeModal('m-task'); renderTasks(); toast('Tarea guardada')
  } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
}

// ─── GANTT ────────────────────────────────────────────────────────────────────
function renderGantt() {
  const GS  = new Date('2025-05-01')
  const GE  = new Date('2025-09-30')
  const TOT = (GE - GS) / 86400000
  const TODAY_PCT = ((new Date() - GS) / 86400000 / TOT * 100).toFixed(1)
  const pp  = d => {
    if (!d) return 0
    const dt = new Date(d)
    if (dt < GS) return 0
    if (dt > GE) return 100
    return Math.round((dt - GS) / 86400000 / TOT * 100)
  }
  const months = [
    { n: 'Mayo', d: 31 }, { n: 'Jun', d: 30 },
    { n: 'Jul',  d: 31 }, { n: 'Ago', d: 31 }, { n: 'Sep', d: 30 },
  ]
  const rows = DATA.tasks.filter(t => t.deadline || t.fechaEst)
  const mhdr = months.map(m => {
    const w = (m.d / TOT * 100).toFixed(2)
    return `<div style="flex:0 0 ${w}%;text-align:center;padding:9px 4px;font-size:11px;font-weight:600;color:#6b7280;border-right:1px solid #e5e7eb;">${m.n}</div>`
  }).join('')

  const brows = rows.length
    ? rows.map((t, i) => {
        const bg = i % 2 === 0 ? '#fff' : '#fafafa'
        const s  = t.fechaEst || t.deadline
        const e  = t.deadline || t.fechaEst
        const l  = pp(s), r = pp(e), w = Math.max(r - l, 1)
        const c  = bco(t.estado)
        return `
          <div style="display:flex;border-bottom:1px solid #e5e7eb;background:${bg};min-height:38px;">
            <div style="min-width:250px;max-width:250px;padding:9px 14px;font-size:12px;border-right:1px solid #e5e7eb;display:flex;align-items:center;gap:6px;overflow:hidden;">
              <span class="ptag" style="flex-shrink:0;">${t.projId}</span>
              <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${t.nombre}</span>
            </div>
            <div style="flex:1;position:relative;">
              <div style="position:absolute;top:0;bottom:0;left:${TODAY_PCT}%;width:2px;background:#dc2626;opacity:.5;z-index:2;"></div>
              <div style="position:absolute;height:18px;top:10px;left:${l}%;width:${w}%;background:${c};border-radius:4px;min-width:4px;opacity:.85;" title="${t.nombre} · ${fd(s)} – ${fd(e)}"></div>
            </div>
          </div>`
      }).join('')
    : '<div style="text-align:center;padding:40px;color:#6b7280;">Sin tareas con fechas.</div>'

  document.getElementById('gantt-content').innerHTML = `
    <div style="min-width:680px;">
      <div style="display:flex;background:#f3f4f6;border-bottom:1px solid #e5e7eb;">
        <div style="min-width:250px;max-width:250px;padding:9px 14px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;color:#6b7280;border-right:1px solid #e5e7eb;">Tarea</div>
        <div style="flex:1;display:flex;">${mhdr}</div>
      </div>
      ${brows}
    </div>`
}

// ─── BUDGET ───────────────────────────────────────────────────────────────────
function renderBudget() {
  let totB = 0, totC = 0, totE = 0
  document.getElementById('b-tbody').innerHTML = DATA.projects.map(p => {
    const bl = p.budget || 0, cm = p.comprometido || 0, ej = p.ejercido || 0
    const sa = bl - cm
    const pc = bl ? Math.round(cm / bl * 100) : 0
    const pe = bl ? Math.round(ej / bl * 100) : 0
    totB += bl; totC += cm; totE += ej
    const ac = pc >= 90 ? 'br' : pc >= 75 ? 'ba' : 'bg'
    const at = pc >= 90 ? 'Riesgo' : pc >= 75 ? 'Ajustado' : 'OK'
    return `
      <tr>
        <td><span class="ptag">${p.id}</span> ${p.nombre}</td>
        <td>${fm(bl)}</td><td>${fm(cm)}</td><td>${pc}%</td>
        <td>${fm(ej)}</td><td>${pe}%</td>
        <td style="font-weight:500;${sa < 0 ? 'color:#dc2626;' : ''}">${fm(sa)}</td>
        <td><span class="badge ${ac}">${at}</span></td>
        <td><button class="btn btn-g btn-sm" data-budget-proj="${p.id}">Actualizar</button></td>
      </tr>`
  }).join('')

  document.getElementById('b-tfoot').innerHTML = `
    <tr style="background:#0b1f3a;">
      <td style="color:#fff;font-weight:600;padding:10px 14px;">TOTAL</td>
      <td style="color:#fff;font-weight:600;padding:10px 14px;">${fm(totB)}</td>
      <td style="color:#fff;font-weight:600;padding:10px 14px;">${fm(totC)}</td>
      <td style="color:#fff;padding:10px 14px;">${totB ? Math.round(totC / totB * 100) : 0}%</td>
      <td style="color:#fff;font-weight:600;padding:10px 14px;">${fm(totE)}</td>
      <td style="color:#fff;padding:10px 14px;">${totB ? Math.round(totE / totB * 100) : 0}%</td>
      <td style="color:#fff;font-weight:600;padding:10px 14px;">${fm(totB - totC)}</td>
      <td colspan="2"></td>
    </tr>`

  document.getElementById('b-bars').innerHTML = `
    <div class="budget-bars-grid">
      ${DATA.projects.map(p => {
        const bl = p.budget || 0, cm = p.comprometido || 0, ej = p.ejercido || 0
        const pc = bl ? Math.round(cm / bl * 100) : 0
        const pe = bl ? Math.round(ej / bl * 100) : 0
        const cc = pc >= 90 ? '#dc2626' : pc >= 75 ? '#d97706' : '#1a56db'
        return `
          <div class="panel"><div class="pb">
            <div style="font-weight:600;font-size:13px;margin-bottom:12px;">${p.id} – ${p.nombre}</div>
            <div class="bbl"><span>Baseline</span><span>${fm(bl)}</span></div>
            <div class="bbt"><div class="bbf" style="width:100%;background:#b5d4f4;"></div></div>
            <div class="bbl"><span>Comprometido</span><span style="color:${cc};font-weight:600;">${fm(cm)} (${pc}%)</span></div>
            <div class="bbt"><div class="bbf" style="width:${Math.min(pc, 100)}%;background:${cc};"></div></div>
            <div class="bbl"><span>Ejercido</span><span style="color:#0d9e6e;font-weight:600;">${fm(ej)} (${pe}%)</span></div>
            <div class="bbt"><div class="bbf" style="width:${Math.min(pe, 100)}%;background:#0d9e6e;"></div></div>
          </div></div>`
      }).join('')}
    </div>`

  document.getElementById('b-tbody').addEventListener('click', e => {
    const btn = e.target.closest('[data-budget-proj]')
    if (btn) openBudgetModal(btn.dataset.budgetProj)
  })
}

function openBudgetModal(id) {
  const p = DATA.projects.find(x => x.id === id)
  if (!p) return
  document.getElementById('b-pid').value   = id
  document.getElementById('b-pname').textContent = `${p.id} – ${p.nombre}`
  document.getElementById('b-baseline').value = p.budget       || 0
  document.getElementById('b-comp').value     = p.comprometido || 0
  document.getElementById('b-ej').value       = p.ejercido     || 0
  openModal('m-budget')
}

async function saveBudget() {
  const id = document.getElementById('b-pid').value
  const p  = DATA.projects.find(x => x.id === id)
  if (!p) return
  p.budget       = parseFloat(document.getElementById('b-baseline').value) || 0
  p.comprometido = parseFloat(document.getElementById('b-comp').value)     || 0
  p.ejercido     = parseFloat(document.getElementById('b-ej').value)       || 0
  setSyncing()
  try {
    await updateBudget(id, { budget: p.budget, comprometido: p.comprometido, ejercido: p.ejercido })
    setSyncOk(); closeModal('m-budget'); renderBudget(); toast('Budget actualizado')
  } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
}

// ─── MILESTONES ───────────────────────────────────────────────────────────────
function openMSModal() {
  document.getElementById('ms-eid').value = ''
  ;['ms-fecha', 'ms-desc', 'ms-resp'].forEach(f => (document.getElementById(f).value = ''))
  document.getElementById('ms-est').value = 'Planificado'
  if (DATA.projects.length) document.getElementById('ms-proj').value = DATA.projects[0].id
  openModal('m-ms')
}

async function saveMS() {
  const eid = document.getElementById('ms-eid').value
  const obj = {
    proj_id:     document.getElementById('ms-proj').value,
    fecha:       document.getElementById('ms-fecha').value || null,
    desc:        document.getElementById('ms-desc').value.trim(),
    responsable: document.getElementById('ms-resp').value.trim(),
    estado:      document.getElementById('ms-est').value,
  }
  if (!obj.desc) { toast('La descripción es obligatoria'); return }
  setSyncing()
  try {
    const saved = await insertMilestone(obj)
    DATA.milestones.push(dbToMs(saved))
    setSyncOk(); closeModal('m-ms'); renderDash(); toast('Milestone guardado')
  } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
}

// ─── RISKS ────────────────────────────────────────────────────────────────────
function openRiskModal() {
  document.getElementById('r-eid').value = ''
  ;['r-desc', 'r-owner', 'r-accion'].forEach(f => (document.getElementById(f).value = ''))
  document.getElementById('r-nivel').value = 'Medio'
  document.getElementById('r-est').value   = 'Abierto'
  if (DATA.projects.length) document.getElementById('r-proj').value = DATA.projects[0].id
  openModal('m-risk')
}

async function saveRisk() {
  const obj = {
    proj_id: document.getElementById('r-proj').value,
    nivel:   document.getElementById('r-nivel').value,
    desc:    document.getElementById('r-desc').value.trim(),
    owner:   document.getElementById('r-owner').value.trim(),
    accion:  document.getElementById('r-accion').value.trim(),
    estado:  document.getElementById('r-est').value,
  }
  if (!obj.desc) { toast('La descripción es obligatoria'); return }
  setSyncing()
  try {
    const saved = await insertRisk(obj)
    DATA.risks.push(dbToRisk(saved))
    setSyncOk(); closeModal('m-risk'); renderDash(); toast('Riesgo guardado')
  } catch(err) { setSyncErr(); toast('Error: ' + err.message) }
}

// ─── WIRE ALL BUTTONS ─────────────────────────────────────────────────────────
function wireButtons() {
  document.getElementById('btn-new-proj').addEventListener('click', openProjModal)
  document.getElementById('btn-new-task').addEventListener('click', openTaskModal)
  document.getElementById('btn-add-ms').addEventListener('click', openMSModal)
  document.getElementById('btn-add-risk').addEventListener('click', openRiskModal)
  document.getElementById('btn-save-proj').addEventListener('click', saveProj)
  document.getElementById('btn-save-task').addEventListener('click', saveTask)
  document.getElementById('btn-save-budget').addEventListener('click', saveBudget)
  document.getElementById('btn-save-ms').addEventListener('click', saveMS)
  document.getElementById('btn-save-risk').addEventListener('click', saveRisk)
  document.getElementById('f-proj').addEventListener('change', renderTasks)
  document.getElementById('f-st').addEventListener('change', renderTasks)
}
