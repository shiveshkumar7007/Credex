import { reportIdSchema } from '@credex/shared'
import { nanoid } from 'nanoid'

const DEFAULT_ID_LENGTH = 21

export function generateUnguessableId(): string {
  return reportIdSchema.parse(nanoid(DEFAULT_ID_LENGTH))
}
