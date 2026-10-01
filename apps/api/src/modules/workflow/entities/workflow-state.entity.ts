import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('workflow_states')
export class WorkflowStateEntity extends WorkspaceScopedEntity {
  @Column({ name: 'workflow_id', type: 'uuid' })
  @Index()
  workflowId: string

  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar', nullable: true })
  color: string | null

  @Column({ type: 'int' })
  position: number

  @Column({ name: 'is_initial', default: false })
  isInitial: boolean

  @Column({ name: 'is_final', default: false })
  isFinal: boolean
}
