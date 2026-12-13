// Prints the n8n workflow with the rules inlined: node n8n/job-scraper/build.mjs
import { readFileSync } from 'node:fs'

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')

// Each top-level `const` or `function` in rules.js, by name, without comments.
const parts = new Map(
  read('rules.js')
    .replace(/^\s*\/\*\*[\s\S]*?\*\/\n/gm, '')
    .replace(/^\s*\/\/.*\n/gm, '')
    .replace(/^export /gm, '')
    .replace(/\n{2,}/g, '\n')
    .split(/^(?=const |function )/m)
    .filter((code) => code.trim())
    .map((code) => [code.match(/^(?:const|function) (\w+)/)[1], code.trim()]),
)

/** The named functions plus everything they use, in their original order. */
export function pick(names) {
  const needed = new Set(names)
  for (const name of needed) {
    for (const other of parts.keys()) {
      if (new RegExp(`\\b${other}\\b`).test(parts.get(name))) needed.add(other)
    }
  }
  return [...parts].filter(([name]) => needed.has(name)).map(([, code]) => code).join('\n')
}

if (import.meta.main) process.stdout.write(
  read('workflow.src.js')
    .replace(/^\/\/.*\n/gm, '')
    .replace(/RULES\(([\w, ]+)\)/g, (_, names) => JSON.stringify(pick(names.split(', ')))),
)
