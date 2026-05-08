import { db } from './supabase.js'

// ─── MAPPING: DB → APP ───────────────────────────────────────────────────────
export const dbToProj = r => ({
  id: r.id, nombre: r.nombre || '', pm: r.pm || '',
  equipos: r.equipos || '', inicio: r.inicio || '', deadline: r.deadline || '',
  avance: r.avance || 0, estado: r.estado || 'On Track',
  prioridad: r.prioridad || 'Media', hito: r.hito || '',
  hitoFecha: r.hito_fecha || '', budget: r.budget || 0,
  comprometido: r.comprometido || 0, ejercido: r.ejercido || 0,
  workroom: r.workroom || '', notas: r.notas || '',
})

export const dbToTask = r => ({
  id: r.id, projId: r.proj_id, nombre: r.nombre || '', desc: r.desc || '',
  responsable: r.responsable || '', equipo: r.equipo || '',
  fechaEst: r.fecha_est || '', deadline: r.deadline || '',
  estado: r.estado || 'No Iniciada', prioridad: r.prioridad || 'Media',
  avance: r.avance || 0, notas: r.notas || '',
})

export const dbToMs = r => ({
  id: r.id, fecha: r.fecha || '', projId: r.proj_id,
  desc: r.desc || '', responsable: r.responsable || '',
  estado: r.estado || 'Planificado',
})

export const dbToRisk = r => ({
  id: r.id, nivel: r.nivel || 'Medio', projId: r.proj_id,
  desc: r.desc || '', owner: r.owner || '',
  accion: r.accion || '', estado: r.estado || 'Abierto',
})

// ─── MAPPING: APP → DB ───────────────────────────────────────────────────────
export const projToDb = p => ({
  id: p.id, nombre: p.nombre, pm: p.pm, equipos: p.equipos,
  inicio: p.inicio || null, deadline: p.deadline || null,
  avance: p.avance, estado: p.estado, prioridad: p.prioridad,
  hito: p.hito, hito_fecha: p.hitoFecha || null,
  budget: p.budget, comprometido: p.comprometido || 0,
  ejercido: p.ejercido || 0, workroom: p.workroom, notas: p.notas,
})

export const taskToDb = t => ({
  proj_id: t.projId, nombre: t.nombre, desc: t.desc,
  responsable: t.responsable, equipo: t.equipo,
  fecha_est: t.fechaEst || null, deadline: t.deadline || null,
  estado: t.estado, prioridad: t.prioridad, avance: t.avance, notas: t.notas,
})

// ─── QUERIES ─────────────────────────────────────────────────────────────────
export async function fetchAll() {
  const [pr, ta, mi, ri] = await Promise.all([
    db.from('projects').select('*').order('created_at'),
    db.from('tasks').select('*').order('created_at'),
    db.from('milestones').select('*').order('fecha'),
    db.from('risks').select('*').order('created_at'),
  ])
  if (pr.error) throw pr.error
  return {
    projects:   (pr.data || []).map(dbToProj),
    tasks:      (ta.data || []).map(dbToTask),
    milestones: (mi.data || []).map(dbToMs),
    risks:      (ri.data || []).map(dbToRisk),
  }
}

export async function upsertProject(proj) {
  const { error } = await db.from('projects').upsert(projToDb(proj))
  if (error) throw error
}

export async function deleteProject(id) {
  const { error } = await db.from('projects').delete().eq('id', id)
  if (error) throw error
}

export async function insertTask(task) {
  const { data, error } = await db.from('tasks').insert(taskToDb(task)).select().single()
  if (error) throw error
  return dbToTask(data)
}

export async function updateTask(id, task) {
  const { error } = await db.from('tasks').update(taskToDb(task)).eq('id', id)
  if (error) throw error
}

export async function deleteTask(id) {
  const { error } = await db.from('tasks').delete().eq('id', id)
  if (error) throw error
}

export async function updateBudget(id, { budget, comprometido, ejercido }) {
  const { error } = await db.from('projects')
    .update({ budget, comprometido, ejercido })
    .eq('id', id)
  if (error) throw error
}

export async function insertMilestone(ms) {
  const { data, error } = await db.from('milestones').insert(ms).select().single()
  if (error) throw error
  return data
}

export async function deleteMilestone(id) {
  const { error } = await db.from('milestones').delete().eq('id', id)
  if (error) throw error
}

export async function insertRisk(risk) {
  const { data, error } = await db.from('risks').insert(risk).select().single()
  if (error) throw error
  return data
}

export async function deleteRisk(id) {
  const { error } = await db.from('risks').delete().eq('id', id)
  if (error) throw error
}
