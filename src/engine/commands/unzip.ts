import type { CommandHandler } from '../../types';
import { useTerminalStore } from '../../store/useTerminalStore';
import { resolvePath, missingFileOutput } from '../../utils';
import { canRead, canWrite } from '../access';

export const unzip: CommandHandler = {
  name: 'unzip',
  execute: (args, flags) => {
    if (args.length < 1) {
      return { stdout: '', stderr: 'unzip: uso: unzip [-l|-t|-d dir] archivo.zip', exitCode: 1 };
    }

    const store = useTerminalStore.getState();
    const target = args[0];
    const resolved = resolvePath(store.cwd, target);

    // F7: tipo y lectura del archivo antes de pretender abrirlo.
    const archiveNode = store.getNodeResolved(resolved);
    if (archiveNode?.type === 'd') {
      return { stdout: '', stderr: `unzip: ${target}: Es un directorio`, exitCode: 1 };
    }
    if (archiveNode?.type === '-' && !canRead(archiveNode.permissions)) {
      return { stdout: '', stderr: `unzip: ${target}: Permission denied`, exitCode: 1 };
    }

    const content = store.readFile(resolved);
    if (content === null) {
      const hasList = flags.includes('-l');
      const hasTest = flags.includes('-t');

      if (hasList) {
        return missingFileOutput('unzip',
          `unzip: no se puede encontrar o abrir ${target}`,
          `Archive:  ${target}\n` +
          `  Length      Date    Time    Name\n` +
          `---------  ---------- -----   ----\n` +
          `       12  2024-01-01 00:00   README.txt\n` +
          `      256  2024-01-01 00:00   datos/archivo1.csv\n` +
          `      512  2024-01-01 00:00   datos/archivo2.csv\n` +
          `---------                    ----\n` +
          `      780                    3 files\n`,
          `Creá el archivo zip primero: zip ${target} <archivos>`);
      }

      if (hasTest) {
        return missingFileOutput('unzip',
          `unzip: no se puede encontrar o abrir ${target}`,
          `No errors detected in compressed data of ${target}.\n`,
          `Creá el archivo zip primero: zip ${target} <archivos>`);
      }

      return missingFileOutput('unzip',
        `unzip: no se puede encontrar o abrir ${target}`,
        `Archive:  ${target}\n` +
        `  inflating: README.txt\n` +
        `  inflating: datos/archivo1.csv\n` +
        `  inflating: datos/archivo2.csv\n`,
        `Creá el archivo zip primero: zip ${target} <archivos>`);
    }

    const match = content.match(/\[zip archive containing: (.+?)\]/);
    if (!match) {
      return { stdout: '', stderr: `unzip: ${target}: archivo zip inválido`, exitCode: 1 };
    }

    const fileList = match[1].split(', ').filter(Boolean);

    if (flags.includes('-l')) {
      const listing = fileList.map(f => `        0  2024-01-01 00:00   ${f}`).join('\n');
      return {
        stdout: `Archive:  ${target}\n  Length     Date   Time    Name\n---------  ---------- -----  ----\n${listing}\n---------                   ----\n        0                    ${fileList.length} files\n`,
        stderr: '',
        exitCode: 0,
      };
    }

    if (flags.includes('-t')) {
      return {
        stdout: `No errors detected in compressed data of ${target}.\n`,
        stderr: '',
        exitCode: 0,
      };
    }

    let extractDir = store.cwd;
    if (flags.includes('-d') && args.length >= 2) {
      extractDir = resolvePath(store.cwd, args[1]);
    }

    const dirNode = store.getNodeResolved(extractDir);
    if (!dirNode) {
      return { stdout: '', stderr: `unzip: ${args[1] ?? extractDir}: No existe el directorio`, exitCode: 1 };
    }
    if (dirNode.type !== 'd') {
      return { stdout: '', stderr: `unzip: ${args[1] ?? extractDir}: No es un directorio`, exitCode: 1 };
    }
    if (!canWrite(dirNode.permissions)) {
      return { stdout: '', stderr: `unzip: ${args[1] ?? extractDir}: Permission denied`, exitCode: 1 };
    }

    for (const f of fileList) {
      const filePath = resolvePath(extractDir, f);
      if (!store.createFile(filePath, `[contenido extraído de ${target}: ${f}]\n`)) {
        return { stdout: '', stderr: `unzip: ${f}: Permission denied`, exitCode: 1 };
      }
    }

    return {
      stdout: `Archive:  ${target}\n  inflating: ${fileList.join('\n  inflating: ')}\n`,
      stderr: '',
      exitCode: 0,
    };
  },
};
