import { expect, it } from 'vitest'
import app from './app.js'

it('GET /api/health returns a valid shared health response', async () => {
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))

  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('Expected the test server to listen on a TCP port')
  }

  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/health`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok' })
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
})
