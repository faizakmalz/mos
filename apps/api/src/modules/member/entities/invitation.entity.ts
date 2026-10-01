import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('invitations')
export class InvitationEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  email: string

  @Column({ name: 'role_id', type: 'uuid', nullable: true })
  roleId: string | null

  @Column({ type: 'varchar' })
  @Index({ unique: true })
  token: string

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date

  @Column({ name: 'accepted_at', type: 'timestamptz', nullable: true })
  acceptedAt: Date | null

  @Column({ name: 'invited_by_id', type: 'uuid' })
  invitedById: string
}
