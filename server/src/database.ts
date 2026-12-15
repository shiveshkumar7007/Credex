import { MongoClient, type Db } from 'mongodb'

let mongoClient: MongoClient | undefined
let connectionPromise: Promise<MongoClient> | undefined

export async function connectToDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('MONGODB_URI is required')
  }

  const dbName = process.env.MONGODB_DB_NAME ?? 'credex'
  mongoClient ??= new MongoClient(uri)
  connectionPromise ??= mongoClient.connect().catch((error: unknown) => {
    connectionPromise = undefined
    throw error
  })

  const connectedClient = await connectionPromise
  const database = connectedClient.db(dbName)
  await database.command({ ping: 1 })
  return database
}

export async function closeDatabaseConnection(): Promise<void> {
  if (!mongoClient) {
    return
  }

  const clientToClose = mongoClient
  mongoClient = undefined
  connectionPromise = undefined
  await clientToClose.close()
}
