import { execSync } from 'node:child_process'
import fs from 'node:fs'

const BINARY_EXTENSIONS = /\.(png|jpe?g|gif|webp|ico|pdf|woff2?|ttf|eot|zip)$/i

const trackedFiles = execSync('git ls-files', { encoding: 'utf8' })
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter(Boolean)

const issues = []

for (const file of trackedFiles) {
  if (!fs.existsSync(file) || BINARY_EXTENSIONS.test(file)) {
    continue
  }
  const buffer = fs.readFileSync(file)
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    issues.push(`${file}: contains UTF-8 BOM`)
  } else if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    issues.push(`${file}: contains UTF-16 LE BOM`)
  } else if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    issues.push(`${file}: contains UTF-16 BE BOM`)
  } else if (buffer.includes(0)) {
    issues.push(`${file}: contains NUL byte (possible binary/UTF-16 encoding)`)
  }
}

if (issues.length > 0) {
  console.error('Text encoding check failed:')
  for (const issue of issues) {
    console.error(`  - ${issue}`)
  }
  process.exit(1)
}

console.log(`Text encoding check passed (${trackedFiles.length} tracked files checked).`)
