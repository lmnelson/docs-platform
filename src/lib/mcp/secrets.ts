import { createCipheriv, createDecipheriv, randomBytes } from "crypto"

/**
 * Simple encryption utilities for storing integration tokens in the database.
 * Uses AES-256-GCM with the NEXTAUTH_SECRET as the encryption key.
 *
 * For production with sensitive data, consider:
 * - AWS Secrets Manager (see terraform/ for AWS setup)
 * - HashiCorp Vault
 * - Vercel's encrypted environment variables for static secrets
 */

const ALGORITHM = "aes-256-gcm"
const IV_LENGTH = 16
const AUTH_TAG_LENGTH = 16

function getEncryptionKey(): Buffer {
  const secret = process.env.NEXTAUTH_SECRET
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET is required for encryption")
  }
  // Derive a 32-byte key from the secret
  return Buffer.from(secret.padEnd(32, "0").slice(0, 32))
}

/**
 * Encrypt a value for storage
 */
export function encrypt(value: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)

  let encrypted = cipher.update(value, "utf8", "hex")
  encrypted += cipher.final("hex")

  const authTag = cipher.getAuthTag()

  // Return iv:authTag:encrypted
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`
}

/**
 * Decrypt a stored value
 */
export function decrypt(encryptedValue: string): string {
  const key = getEncryptionKey()
  const [ivHex, authTagHex, encrypted] = encryptedValue.split(":")

  if (!ivHex || !authTagHex || !encrypted) {
    throw new Error("Invalid encrypted value format")
  }

  const iv = Buffer.from(ivHex, "hex")
  const authTag = Buffer.from(authTagHex, "hex")
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(authTag)

  let decrypted = decipher.update(encrypted, "hex", "utf8")
  decrypted += decipher.final("utf8")

  return decrypted
}

/**
 * Store a secret (encrypts and returns the encrypted value)
 * The caller is responsible for storing this in the database
 */
export async function storeSecret(
  _name: string,
  value: string
): Promise<string> {
  return encrypt(value)
}

/**
 * Retrieve a secret (decrypts the stored value)
 */
export async function getSecret(encryptedValue: string): Promise<string> {
  return decrypt(encryptedValue)
}

/**
 * Delete a secret (no-op for database storage, handled by caller)
 */
export async function deleteSecret(_name: string): Promise<void> {
  // No-op - the caller handles deletion from database
}
