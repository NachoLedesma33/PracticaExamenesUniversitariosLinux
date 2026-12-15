import { describe, it, expect, beforeEach } from 'vitest'
import { ls } from './ls'
import { useTerminalStore } from '../../store/useTerminalStore'
import { executeCommand } from '../executor'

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

describe('ls --color (Fase colores ANSI)', () => {
  const setupColores = () => {
    const store = useTerminalStore.getState()
    store.createDir(`${HOME}/carpeta`)
    store.createFile(`${HOME}/run.sh`, '#!/bin/bash\n')
    const node = store.getNode(`${HOME}/run.sh`)!
    store.setNode(`${HOME}/run.sh`, { ...node, permissions: { ...node.permissions, mode: '755' } })
    store.createFile(`${HOME}/plano.txt`, 'x')
    store.createFile(`${HOME}/paleta.png`, 'x')
    executeCommand('ln -s plano.txt enlace_ok')
    executeCommand('ln -s /noexiste123.txt enlace_roto')
    return store
  }

  it('con ctx.color (terminal): dir azul, ejecutable verde, symlink cyan, roto rojo', () => {
    setupColores()
    const out = ls.execute([], [], undefined, { color: true }).stdout
    expect(out).toContain('\x1b[01;34mcarpeta\x1b[0m')
    expect(out).toContain('\x1b[01;32mrun.sh\x1b[0m')
    expect(out).toContain('\x1b[01;36menlace_ok\x1b[0m')
    expect(out).toContain('\x1b[01;31menlace_roto\x1b[0m')
    expect(out).toContain('\x1b[01;35mpaleta.png\x1b[0m')
    expect(out).toContain('\nplano.txt\n')
  })

  it('sin ctx.color: texto plano (default para tests/scripts)', () => {
    setupColores()
    const out = executeCommand('ls').stdout
    expect(out).not.toContain('\x1b[')
    expect(out).toContain('carpeta')
  })

  it('--color=never manda sobre la terminal; --color=always sin terminal prende', () => {
    setupColores()
    expect(ls.execute([], ['--color=never'], undefined, { color: true }).stdout).not.toContain('\x1b[')
    expect(ls.execute([], ['--color=always']).stdout).toContain('\x1b[01;34mcarpeta\x1b[0m')
  })

  it('vía executor interactivo ({color:true}) colorea; en pipeline no', () => {
    setupColores()
    expect(executeCommand('ls', { color: true }).stdout).toContain('\x1b[01;34mcarpeta\x1b[0m')
    expect(executeCommand('ls | cat', { color: true }).stdout).not.toContain('\x1b[')
    expect(executeCommand('ls > salida.txt', { color: true }).exitCode).toBe(0)
    expect(useTerminalStore.getState().readFile(`${HOME}/salida.txt`)).not.toContain('\x1b[')
  })

  it('-l también colorea el nombre (sin romper las columnas previas)', () => {
    setupColores()
    const out = ls.execute([], ['-l'], undefined, { color: true }).stdout
    expect(out).toContain('\x1b[01;34mcarpeta\x1b[0m')
    expect(out).toContain('\x1b[01;32mrun.sh\x1b[0m')
  })
})
