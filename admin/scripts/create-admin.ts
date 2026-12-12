// Creates (or resets the password of) an admin user. There is no sign-up page; this is how the first admin is made.
//   npm run create-admin -- --email you@example.com --name "Your Name"
// The password is read from ADMIN_PASSWORD if set, otherwise prompted for (hidden input is not available in every
// terminal, so prefer ADMIN_PASSWORD in a non-shared shell).
import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { closeDb, getDb, schema } from '../db'
import { MIN_PASSWORD_LENGTH, hashPassword } from '../lib/crypto'

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`)
  return index > -1 ? process.argv[index + 1] : undefined
}

async function main() {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const email = (arg('email') ?? (await rl.question('Email: '))).trim().toLowerCase()
  const name = (arg('name') ?? (await rl.question('Name: '))).trim()
  const password = process.env.ADMIN_PASSWORD ?? (await rl.question(`Password (at least ${MIN_PASSWORD_LENGTH} characters): `))
  rl.close()

  const parsed = z
    .object({ email: z.email(), name: z.string().min(1).max(100), password: z.string().min(MIN_PASSWORD_LENGTH).max(200) })
    .safeParse({ email, name, password })
  if (!parsed.success) {
    console.error(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n'))
    process.exitCode = 1
    return
  }

  const db = getDb()
  const passwordHash = await hashPassword(parsed.data.password)
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email))
  if (existing) {
    await db.update(schema.users).set({ name, passwordHash, role: 'admin' }).where(eq(schema.users.id, existing.id))
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id))
    console.log(`Updated ${email}: role admin, new password set, existing sessions signed out.`)
  } else {
    await db.insert(schema.users).values({ email, name, passwordHash, role: 'admin' })
    console.log(`Created admin ${email}.`)
  }
}

main()
  .catch((error) => {
    console.error('create-admin failed:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => closeDb())
