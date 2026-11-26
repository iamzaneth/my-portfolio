import { useSyncExternalStore } from 'react'

const systemMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const storageKey = 'zaneth:full-motion'
const listeners = new Set<() => void>()

function restoredChoice() {
  try { return sessionStorage.getItem(storageKey) === 'yes' }
  catch { return false }
}

let allowed = restoredChoice()
const systemReducesMotion = () => systemMotion.matches
export const getReducedMotion = () => systemReducesMotion() && !allowed

export function subscribeToMotionPreference(callback: () => void) {
  listeners.add(callback)
  systemMotion.addEventListener('change', callback)
  return () => {
    listeners.delete(callback)
    systemMotion.removeEventListener('change', callback)
  }
}

export function allowFullMotion(next: boolean) {
  if (allowed === next) return
  allowed = next
  try {
    if (next) sessionStorage.setItem(storageKey, 'yes')
    else sessionStorage.removeItem(storageKey)
  } catch { /* The page can still honor the choice when storage is blocked. */ }
  listeners.forEach(listener => listener())
}

export function useMotionPreference() {
  return useSyncExternalStore(subscribeToMotionPreference, getReducedMotion, () => true)
}

export function useSystemReducedMotion() {
  return useSyncExternalStore(subscribeToMotionPreference, systemReducesMotion, () => false)
}
