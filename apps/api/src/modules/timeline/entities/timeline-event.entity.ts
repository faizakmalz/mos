import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('timeline_events')
export class TimelineEventEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ name: 'event_type', type: 'varchar' })
  @Index()
  eventType: string // milestone, deadline, review, kickoff, meeting, release, custom

  @Column({ name: 'entity_type', type: 'varchar', nullable: true })
  @Index()
  entityType: string | null // project, team, task, goal, null (workspace-level)

  @Column({ name: 'entity_id', type: 'uuid', nullable: true })
  @Index()
  entityId: string | null

  @Column({ name: 'start_date', type: 'timestamptz' })
  startDate: Date

  @Column({ name: 'end_date', type: 'timestamptz', nullable: true })
  endDate: Date | null

  @Column({ type: 'varchar', default: 'scheduled' })
  @Index()
  status: string // scheduled, in_progress, completed, cancelled, delayed

  @Column({ type: 'varchar', nullable: true })
  color: string | null

  @Column({ name: 'owner_member_id', type: 'uuid', nullable: true })
  ownerMemberId: string | null

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null
}
