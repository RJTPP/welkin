import { invoke } from '@tauri-apps/api/core'

export const commands = {
  ',': ['settings','Open Settings'], h: ['hide','Hide Welkin'], q: ['quit','Quit Welkin'],
  '1': ['size-100','100%'], '2': ['size-70','70%'], '3': ['size-50','50%'],
  k: ['clock','Cycle clock'], t: ['top','Toggle Keep on top'],
} as const

export function localCommand(e: KeyboardEvent) {
  if (!e.metaKey || e.altKey || e.shiftKey || e.ctrlKey || e.isComposing || e.defaultPrevented) return
  const key = e.key.toLowerCase()
  if (!Object.hasOwn(commands,key)) return
  if (['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName) && ['k','t'].includes(key)) return
  return commands[key as keyof typeof commands][0]
}

export function dispatchKey(e: KeyboardEvent) {
  const action = localCommand(e)
  if (!action) return
  e.preventDefault()
  if (!e.repeat) void invoke('local_action',{ action })
}

export function recordKey(e: KeyboardEvent) {
  if (e.isComposing || e.repeat || !e.ctrlKey || !e.metaKey || e.altKey || e.shiftKey) return
  const code = /^(?:Key([A-Z])|Digit([0-9]))$/.exec(e.code)
  if (code) return 'Control+Command+' + (code[1] ?? code[2])
}

export const globalActions = ['Show or hide Welkin','Restore interaction']
