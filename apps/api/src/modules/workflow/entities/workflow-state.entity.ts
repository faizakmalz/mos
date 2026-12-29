import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('workflow_states')
export class WorkflowStateEntity extends WorkspaceScopedEntity {
  @Column({ name: 'workflow_id', type: 'uuid' })
  @Index()
  workflowId: string

  @Column({ type: 'varchar' })
  name: string

  @Column({ name: 'color', type: 'varchar', nullable: true })
  color: string | null

  @Column({ name: 'status_category', type: 'varchar', length: 24, nullable: true })
  statusCategory: string | null

  @Column({ name: 'notify_target_type', type: 'varchar', length: 32, default: 'none' })
  notifyTargetType: string

  @Column({ name: 'notify_member_id', type: 'uuid', nullable: true })
  notifyMemberId: string | null

  @Column({ name: 'notify_role_id', type: 'uuid', nullable: true })
  notifyRoleId: string | null

  @Column({ name: 'auto_assign_reviewer', type: 'varchar', length: 32, default: 'none' })
  autoAssignReviewer: string

  @Column({ type: 'int' })
  position: number

  @Column({ name: 'is_initial', default: false })
  isInitial: boolean

  @Column({ name: 'is_final', default: false })
  isFinal: boolean
}
