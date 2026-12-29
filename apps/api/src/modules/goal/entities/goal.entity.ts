import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('goals')
export class GoalEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ name: 'owner_type', type: 'varchar' })
  ownerType: string

  @Column({ name: 'owner_id', type: 'uuid' })
  @Index()
  ownerId: string

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  target: number | null

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  current: number

  @Column({ type: 'varchar', default: 'draft' })
  status: string

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate: Date | null

  @Column({ name: 'parent_goal_id', type: 'uuid', nullable: true })
  @Index()
  parentGoalId: string | null

  @Column({ name: 'metric_source', type: 'varchar', length: 32, default: 'manual' })
  metricSource: string
}
