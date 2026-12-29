import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('projects')
export class ProjectEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar', nullable: true })
  code: string | null

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ name: 'team_id', type: 'uuid', nullable: true })
  @Index()
  teamId: string | null

  @Column({ name: 'workflow_id', type: 'uuid', nullable: true })
  @Index()
  workflowId: string | null

  @Column({ name: 'owner_member_id', type: 'uuid', nullable: true })
  ownerMemberId: string | null

  @Column({ name: 'client_name', type: 'varchar', nullable: true })
  clientName: string | null

  @Column({ name: 'client_contact', type: 'varchar', nullable: true })
  clientContact: string | null

  @Column({ type: 'varchar', default: 'draft' })
  status: string

  @Column({ type: 'varchar', default: 'medium' })
  priority: string

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate: Date | null

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate: Date | null

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  progress: number

  @Column({ name: 'budget_amount', type: 'bigint', nullable: true })
  budgetAmount: string | null

  @Column({ name: 'billed_amount', type: 'bigint', nullable: true })
  billedAmount: string | null

  @Column({ name: 'related_doc_ids', type: 'jsonb', default: () => "'[]'" })
  relatedDocIds: string[]
}
