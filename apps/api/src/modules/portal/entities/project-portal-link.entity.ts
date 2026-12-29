import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('project_portal_links')
export class ProjectPortalLinkEntity extends WorkspaceScopedEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  @Index()
  projectId: string

  @Column({ type: 'varchar' })
  @Index({ unique: true })
  token: string

  @Column({ name: 'pin_hash', type: 'varchar', nullable: true })
  pinHash: string | null

  @Column({ name: 'revision_limit', type: 'int', default: 3 })
  revisionLimit: number

  @Column({ name: 'revision_count', type: 'int', default: 0 })
  revisionCount: number

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt: Date | null

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null
}
