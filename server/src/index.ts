import app from './app.js'

const port = Number.parseInt(process.env.PORT ?? '3000', 10)

app.listen(port, '0.0.0.0', () => {
  console.log(`Credex API listening on port ${port}`)
})
