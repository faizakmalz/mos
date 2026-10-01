import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('workflows')
export class WorkflowEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  name: string

  @Column({ name: 'entity_type', type: 'varchar' })
  @Index()
  entityType: string

  @Column({ name: 'is_default', default: false })
  isDefault: boolean
}
