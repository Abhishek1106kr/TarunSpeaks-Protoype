import 'dotenv/config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GET } from '@/app/api/public/sites/[site]/content/route'
import { closeDb, getDb, schema } from '@/db'

const KEY = 'test-cms-read-key-0123456789' // gitleaks:allow
const call = (site: string, auth?: string) =>
  GET(new Request(`http://localhost/api/public/sites/${site}/content`, { headers: auth ? { authorization: auth } : {} }), { params: Promise.resolve({ site }) })

describe('public content API auth', () => {
  const saved = process.env.CMS_READ_KEY
  beforeAll(() => {
    process.env.CMS_READ_KEY = KEY
  })
  afterAll(() => {
    if (saved === undefined) delete process.env.CMS_READ_KEY
    else process.env.CMS_READ_KEY = saved
  })

  it('refuses a missing, wrong or malformed key without caching', async () => {
    for (const auth of [undefined, 'Bearer wrong-key-wrong-key-wrong', `Basic ${KEY}`, `Bearer ${KEY}x`]) {
      const res = await call('brand', auth)
      expect(res.status).toBe(401)
      expect(res.headers.get('cache-control')).toBe('no-store')
    }
  })

  it('refuses everything when the key is unset or too short', async () => {
    process.env.CMS_READ_KEY = 'short'
    expect((await call('brand', 'Bearer short')).status).toBe(401)
    delete process.env.CMS_READ_KEY
    expect((await call('brand', 'Bearer ')).status).toBe(401)
    process.env.CMS_READ_KEY = KEY
  })

  it('answers 404 for an unknown site', async () => {
    expect((await call('other', `Bearer ${KEY}`)).status).toBe(404)
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('public content API body', () => {
  afterAll(() => closeDb())
  it('returns the published content in the contract shape', async () => {
    process.env.CMS_READ_KEY = KEY
    const res = await call('portfolio', `Bearer ${KEY}`)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = await res.json()
    expect(body.site).toBe('portfolio')
    expect(typeof body.version).toBe('number')
    expect(body.documents).toBeTypeOf('object')
    expect(body.publishedAt === null || typeof body.publishedAt === 'string').toBe(true)
  })
})
