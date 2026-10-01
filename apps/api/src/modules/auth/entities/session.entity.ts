import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('sessions')
export class SessionEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  @Index()
  userId: string

  @Column({ name: 'refresh_token_hash', type: 'varchar' })
  refreshTokenHash: string

  @Column({ name: 'device_info', type: 'varchar', nullable: true })
  deviceInfo: string | null

  @Column({ name: 'ip_address', type: 'varchar', nullable: true })
  ipAddress: string | null

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null
}
