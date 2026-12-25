// Copies the code editor into public/, so browsers load it from this website.
import { cp, rm } from 'node:fs/promises'

const target = new URL('../public/monaco/', import.meta.url)
await rm(target, { recursive: true, force: true })
await cp(new URL('../node_modules/monaco-editor/min/vs', import.meta.url), new URL('vs', target), { recursive: true })
await cp(new URL('../node_modules/monaco-editor/LICENSE', import.meta.url), new URL('LICENSE.txt', target))
