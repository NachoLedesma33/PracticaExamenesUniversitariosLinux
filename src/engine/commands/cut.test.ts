import { describe, it, expect, beforeEach } from 'vitest'
import { cut } from './cut'
import { executeCommand } from '../executor'
import { useTerminalStore } from '../../store/useTerminalStore'

beforeEach(() => {
  const store = useTerminalStore.getState()
  store.resetFS()
  store.setCwd('/home/usuario')
  store.createDir('/home')
  store.createDir('/home/usuario')
  store.createFile('/home/usuario/datos.csv', 'nombre,edad,ciudad\nJuan,30,Buenos Aires\nMaria,25,Cordoba')
  store.createFile('/home/usuario/notas.txt', 'Apuntes de la materia Sistemas Operativos.')
})

describe('cut', () => {
  it('extracts column with inline flag -d,', () => {
    const result = cut.execute(['datos.csv'], ['-d,', '-f1'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('nombre\nJuan\nMaria\n')
  })

  it('extracts column with decomposed flags -d ,', () => {
    const result = cut.execute(['datos.csv'], ['-d', ',', '-f', '1'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('nombre\nJuan\nMaria\n')
  })

  it('extracts second column', () => {
    const result = cut.execute(['datos.csv'], ['-d,', '-f2'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('edad\n30\n25\n')
  })

  it('extracts fields 1,3 with space-separated -f flag', () => {
    const result = cut.execute(['notas.txt'], ['-d', ' ', '-f', '1,3'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('Apuntes la\n')
  })

  it('extracts fields with -f value in args (space-separated)', () => {
    const result = cut.execute(['datos.csv'], ['-d,', '-f', '1,3'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('nombre,ciudad\nJuan,Buenos Aires\nMaria,Cordoba\n')
  })

  it('handles -d with space delimiter', () => {
    const result = cut.execute(['notas.txt'], ['-d', ' ', '-f1'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('Apuntes\n')
  })

  it('returns error for missing file', () => {
    const result = cut.execute(['no-existe.csv'], ['-d,', '-f1'])
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('No existe')
  })

  it('returns error for missing args', () => {
    const result = cut.execute([], ['-d,', '-f1'])
    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('falta')
  })

  it('resuelve -d y -f separados con valores en args (salida del parser real)', () => {
    const result = cut.execute([' ', '1,3', 'notas.txt'], ['-d', '-f'])
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe('Apuntes la\n')
  })

  it('pipeline echo | tr -s | cut -d " " -f 2', () => {
    const r = executeCommand(`echo "uno  dos   tres" | tr -s ' ' | cut -d ' ' -f 2`)
    expect(r.exitCode).toBe(0)
    expect(r.stdout).toBe('dos\n')
  })

  it('pipeline free | grep | tr | cut (script de Swap)', () => {
    const total = executeCommand(`free -m | grep "^Swap:" | tr -s ' ' | cut -d ' ' -f 2`)
    expect(total.stdout).toBe('2048\n')
    const libre = executeCommand(`free -m | grep "^Swap:" | tr -s ' ' | cut -d ' ' -f 4`)
    expect(libre.stdout).toBe('1592\n')
  })

  it('orden inverso de flags: -f antes que -d', () => {
    const r = executeCommand(`echo "a b c" | cut -f 3 -d ' '`)
    expect(r.stdout).toBe('c\n')
  })

  it('sin -f/-c/-b: exit 1, no vuelca el archivo entero (F2)', () => {
    const r = executeCommand('cut datos.csv')
    expect(r.exitCode).toBe(1)
    expect(r.stdout).toBe('')
    expect(r.stderr).toContain('must specify a list of columns')
  })

  it('solo -d sin -f: exit 1 (F2)', () => {
    const r = executeCommand('cut -d , datos.csv')
    expect(r.exitCode).toBe(1)
    expect(r.stderr).toContain('must specify a list of columns')
  })
})
