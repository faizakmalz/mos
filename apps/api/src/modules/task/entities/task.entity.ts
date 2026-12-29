import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('tasks')
export class TaskEntity extends WorkspaceScopedEntity {
  @Column({ name: 'project_id', type: 'uuid' })
  @Index()
  projectId: string

  @Column({ name: 'parent_task_id', type: 'uuid', nullable: true })
  @Index()
  parentTaskId: string | null

  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ type: 'varchar', default: 'backlog' })
  status: string

  @Column({ name: 'workflow_id', type: 'uuid', nullable: true })
  @Index()
  workflowId: string | null

  @Column({ name: 'workflow_state_id', type: 'uuid', nullable: true })
  @Index()
  workflowStateId: string | null

  @Column({ type: 'varchar', default: 'medium' })
  priority: string

  @Column({ name: 'assignee_id', type: 'uuid', nullable: true })
  assigneeId: string | null

  @Column({ name: 'reviewer_id', type: 'uuid', nullable: true })
  reviewerId: string | null

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate: Date | null

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate: Date | null

  @Column({ type: 'int', default: 0 })
  position: number

  @Column({ name: 'recurrence_rule', type: 'varchar', nullable: true })
  recurrenceRule: 'none' | 'monthly' | 'quarterly' | 'yearly' | null

  @Column({ type: 'jsonb', nullable: true })
  checklist: Array<{ id: string; label: string; done: boolean }> | null

  @Column({ name: 'related_doc_ids', type: 'jsonb', default: () => "'[]'" })
  relatedDocIds: string[]
}
