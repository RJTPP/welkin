import { expect, it } from 'vitest'
import { localCommand, recordKey } from './shortcuts'

function key(options: Partial<KeyboardEvent>) {
  return { key:'k', code:'KeyK', metaKey:true, ...options } as KeyboardEvent
}

it('keeps editing and composition separate from window actions', () => {
  expect(localCommand(key({}))).toBe('clock')
  expect(localCommand(key({key:'1'}))).toBe('size-100')
  expect(localCommand(key({target:{tagName:'INPUT'} as HTMLElement}))).toBeUndefined()
  expect(localCommand(key({isComposing:true}))).toBeUndefined()
  expect(localCommand(key({key:'s'}))).toBeUndefined()
  expect(localCommand(key({ctrlKey:true}))).toBeUndefined()
})

it('records only a dedicated modified letter or digit, on the first press', () => {
  expect(recordKey(key({ctrlKey:true}))).toBe('Control+Command+K')
  expect(recordKey(key({ctrlKey:true,code:'Digit2'}))).toBe('Control+Command+2')
  expect(recordKey(key({}))).toBeUndefined()
  expect(recordKey(key({ctrlKey:true,repeat:true}))).toBeUndefined()
  expect(recordKey(key({ctrlKey:true,code:'Backspace'}))).toBeUndefined()
})
