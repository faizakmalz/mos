import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('notifications')
export class NotificationEntity extends WorkspaceScopedEntity {
  @Column({ name: 'recipient_member_id', type: 'uuid' })
  @Index()
  recipientMemberId: string

  @Column({ name: 'actor_member_id', type: 'uuid', nullable: true })
  actorMemberId: string | null

  @Column({ type: 'varchar', length: 64 })
  type: string

  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'text', nullable: true })
  body: string | null

  @Column({ name: 'entity_type', type: 'varchar', length: 32 })
  entityType: string

  @Column({ name: 'entity_id', type: 'uuid' })
  @Index()
  entityId: string

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  projectId: string | null

  @Column({ name: 'is_read', type: 'boolean', default: false })
  @Index()
  isRead: boolean

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt: Date | null
}
