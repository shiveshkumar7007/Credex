import { spawn } from 'node:child_process'
import net from 'node:net'
import { fileURLToPath } from 'node:url'

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (!address || typeof address === 'string') {
        server.close()
        reject(new Error('Failed to allocate an ephemeral port'))
        return
      }
      const { port } = address
      server.close((err) => (err ? reject(err) : resolve(port)))
    })
  })
}

async function waitForHealth(baseUrl, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  let lastError = null

  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`)
      if (res.status === 200) {
        return res
      }
    } catch (error) {
      lastError = error
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  }

  throw new Error(
    `Timed out waiting for ${baseUrl}/api/health: ${lastError instanceof Error ? lastError.message : 'no response'}`,
  )
}

async function main() {
  const port = await getFreePort()
  const baseUrl = `http://127.0.0.1:${port}`
  const serverEntry = fileURLToPath(new URL('../server/dist/index.js', import.meta.url))

  const child = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
      DATABASE_URL: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString()
  })
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString()
  })

  try {
    const healthRes = await waitForHealth(baseUrl)
    const healthJson = await healthRes.json()
    if (healthRes.status !== 200 || healthJson.status !== 'ok') {
      throw new Error(
        `Unexpected /api/health response: ${healthRes.status} ${JSON.stringify(healthJson)}`,
      )
    }
    console.log(`GET /api/health -> ${healthRes.status} ${JSON.stringify(healthJson)}`)

    const dbRes = await fetch(`${baseUrl}/api/health/db`)
    const dbJson = await dbRes.json()
    if (dbRes.status !== 503 || dbJson.status !== 'error' || dbJson.database !== 'unreachable') {
      throw new Error(
        `Unexpected /api/health/db response: ${dbRes.status} ${JSON.stringify(dbJson)}`,
      )
    }
    console.log(`GET /api/health/db -> ${dbRes.status} ${JSON.stringify(dbJson)}`)

    const pageRes = await fetch(`${baseUrl}/`)
    const contentType = pageRes.headers.get('content-type') ?? ''
    const html = await pageRes.text()
    if (
      pageRes.status !== 200 ||
      !contentType.includes('text/html') ||
      !html.includes('<div id="root">')
    ) {
      throw new Error(`Unexpected / HTML response: ${pageRes.status} ${contentType}`)
    }
    console.log(`GET / -> ${pageRes.status} (${contentType}, ${html.length} bytes)`)
  } catch (error) {
    console.error('Smoke check failed.')
    if (stdout) console.error('Server stdout:', stdout)
    if (stderr) console.error('Server stderr:', stderr)
    throw error
  } finally {
    child.kill('SIGTERM')
    await new Promise((resolve) => {
      child.once('exit', resolve)
      setTimeout(resolve, 2_000)
    })
  }
}

await main()
