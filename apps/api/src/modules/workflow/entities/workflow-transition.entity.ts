import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('workflow_transitions')
export class WorkflowTransitionEntity extends WorkspaceScopedEntity {
  @Column({ name: 'workflow_id', type: 'uuid' })
  @Index()
  workflowId: string

  @Column({ name: 'from_state_id', type: 'uuid' })
  fromStateId: string

  @Column({ name: 'to_state_id', type: 'uuid' })
  toStateId: string

  @Column({ type: 'varchar', nullable: true })
  name: string | null

  @Column({ name: 'required_role', type: 'varchar', nullable: true })
  requiredRole: string | null
}
