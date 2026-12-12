import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import bcrypt from 'bcryptjs'

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url')

// Constant-time comparison for shared secrets of possibly different lengths.
export function safeEqual(a: string, b: string) {
  const left = Buffer.from(sha256(a))
  const right = Buffer.from(sha256(b))
  return timingSafeEqual(left, right)
}

const BCRYPT_COST = 12

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST)
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash)

export const MIN_PASSWORD_LENGTH = 12
