import { describe, it, expect, beforeEach } from 'vitest'
import { ls } from './ls'
import { useTerminalStore } from '../../store/useTerminalStore'

const HOME = '/home/usuario'

beforeEach(() => {
  const store = useTerminalStore.getState()
  store.resetFS()
  store.setCwd(HOME)
})

describe('ls', () => {
  it('shows inode with -i', () => {
    const store = useTerminalStore.getState()
    const inode = store.getNode(`${HOME}/notas.txt`)!.inode

    const result = ls.execute([], ['-i'])

    expect(result.exitCode).toBe(0)
    // ls real alinea la columna al i-nodo más ancho del listado (sin espacio inicial si es el máximo)
    expect(result.stdout).toContain(`${inode} notas.txt`)
  })

  it('shows hidden files with -a', () => {
    useTerminalStore.getState().createFile(`${HOME}/.oculto`, 'x')

    const result = ls.execute([], ['-a'])

    expect(result.stdout).toContain('.oculto')
  })

  it('shows details with -l', () => {
    const result = ls.execute([], ['-l'])

    expect(result.stdout).toContain('total')
    expect(result.stdout).toMatch(/1 usuario usuarios/)
  })

  it('alinea -l: fecha y nombre arrancan igual aunque un tamaño sea grande', () => {
    const store = useTerminalStore.getState()
    store.createFile(`${HOME}/big.txt`, 'x'.repeat(150000))

    const result = ls.execute([], ['-l'])

    const all = result.stdout.trim().split('\n')
    const big = all.find((l) => l.endsWith('big.txt'))!
    const small = all.find((l) => l.endsWith('notas.txt'))!
    expect(big).toBeTruthy()
    expect(small).toBeTruthy()
    const monthRe = /\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)\b/
    expect(big.search(monthRe)).toBe(small.search(monthRe))
    expect(big.indexOf('big.txt')).toBe(small.indexOf('notas.txt'))
  })

  it('lists subdirectories with -R', () => {
    const store = useTerminalStore.getState()
    store.createDir(`${HOME}/sub`)
    store.createFile(`${HOME}/sub/hijo.txt`, 'x')

    const result = ls.execute([], ['-R'])

    expect(result.stdout).toContain(`${HOME}/sub:`)
    expect(result.stdout).toContain('hijo.txt')
  })

  it('sorts by size with -S', () => {
    const store = useTerminalStore.getState()
    store.createDir(`${HOME}/orden`)
    store.createFile(`${HOME}/orden/pequeno`, 'a')
    store.createFile(`${HOME}/orden/grande`, 'abcdefghij')
    store.createFile(`${HOME}/orden/mediano`, 'abc')
    store.setCwd(`${HOME}/orden`)

    const result = ls.execute([], ['-S'])

    expect(result.stdout.trim().split('\n')).toEqual(['grande', 'mediano', 'pequeno'])
  })

  it('sorts by inode as recency proxy with -t', () => {
    const store = useTerminalStore.getState()
    store.createDir(`${HOME}/orden`)
    store.createFile(`${HOME}/orden/primero`, 'a')
    store.createFile(`${HOME}/orden/segundo`, 'b')
    store.createFile(`${HOME}/orden/tercero`, 'c')
    store.setCwd(`${HOME}/orden`)

    const result = ls.execute([], ['-t'])

    expect(result.stdout.trim().split('\n')).toEqual(['tercero', 'segundo', 'primero'])
  })
})
