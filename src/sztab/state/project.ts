import type { Control } from '../georeference'
import type { Mark } from '../scene'

export type Layer = { id: string, name: string, visible: boolean, locked: boolean, opacity: number }
export type Item = { id: string, layer: string, mark: Mark }
export type Project = { layers: Layer[], items: Item[], controls?: Control[] }

export function newLayer(name: string): Layer {
  return { id: crypto.randomUUID(), name, visible: true, locked: false, opacity: 100 }
}

export function emptyProject(name: string): Project {
  return { layers: [newLayer(name)], items: [] }
}

export function editable(project: Project, id: string) {
  return project.layers.some(layer => layer.id === id && layer.visible && !layer.locked)
}

export function addLayer(project: Project, name: string): Project {
  return { ...project, layers: [...project.layers, newLayer(name)] }
}

export function updateLayer(project: Project, id: string, patch: Partial<Omit<Layer, 'id'>>): Project {
  if (patch.opacity !== undefined && !(patch.opacity >= 0 && patch.opacity <= 100)) return project
  return { ...project, layers: project.layers.map(l => l.id === id ? { ...l, ...patch } : l) }
}

export function removeLayer(project: Project, id: string): Project {
  if (project.layers.length <= 1 || !project.layers.some(l => l.id === id && !l.locked)) return project
  return { ...project, layers: project.layers.filter(l => l.id !== id), items: project.items.filter(i => i.layer !== id) }
}

export function putItem(project: Project, item: Item): Project {
  const old = project.items.find(i => i.id === item.id)
  if (!editable(project, item.layer) || (old && !editable(project, old.layer))) return project
  return { ...project, items: old ? project.items.map(i => i === old ? item : i) : [...project.items, item] }
}

export function removeItem(project: Project, id: string): Project {
  const old = project.items.find(i => i.id === id)
  if (!old || !editable(project, old.layer)) return project
  return { ...project, items: project.items.filter(i => i !== old) }
}
