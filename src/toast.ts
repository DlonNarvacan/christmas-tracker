import { useSyncExternalStore } from 'react'

export interface Toast {
  text: string
  undo: boolean
  id: number
}

let current: Toast | null = null
let timer: number | undefined
let seq = 0
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

/** Shows a short message at the bottom; `undo` adds an Undo button. */
export function toast(text: string, undo = false): void {
  current = { text, undo, id: ++seq }
  window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    current = null
    emit()
  }, undo ? 6000 : 3500)
  emit()
}

export function dismissToast(): void {
  current = null
  emit()
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    l => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current
  )
}
