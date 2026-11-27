import { del, entries, set } from 'idb-keyval'

export interface SavedDrawing {
  id: string
  title: string
  updatedAt: number
  dataUrl: string
  thumbnailUrl: string
}

const KEY_PREFIX = 'doodlepad:drawing:'

export async function getAllDrawings(): Promise<SavedDrawing[]> {
  const allEntries = await entries<string, SavedDrawing>()
  return allEntries
    .filter(([key]) => typeof key === 'string' && key.startsWith(KEY_PREFIX))
    .map(([, value]) => value)
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function saveDrawing(drawing: SavedDrawing): Promise<void> {
  await set(`${KEY_PREFIX}${drawing.id}`, drawing)
}

export async function deleteDrawing(id: string): Promise<void> {
  await del(`${KEY_PREFIX}${id}`)
}
