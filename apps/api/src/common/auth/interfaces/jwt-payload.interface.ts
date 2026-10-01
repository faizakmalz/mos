/**
 * JWT token payload structure.
 * sub = user id (UUID), consistent with JWT standard.
 */
export interface JwtPayload {
  /** User ID */
  sub: string
  /** User email */
  email: string
  /** Token issued at */
  iat?: number
  /** Token expiry */
  exp?: number
}
