import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()
const clientDistPath = fileURLToPath(new URL('../../client/dist/', import.meta.url))

app.get('/api/health', (_request, response) => {
  response.status(200).json({ status: 'ok' })
})

app.use(express.static(clientDistPath))
app.get(/^(?!\/api(?:\/|$)).*/, (_request, response) => {
  response.sendFile(path.join(clientDistPath, 'index.html'))
})

export default app
