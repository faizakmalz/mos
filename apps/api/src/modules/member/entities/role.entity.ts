import { Entity, Column } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('roles')
export class RoleEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ name: 'is_system', default: false })
  isSystem: boolean

  @Column({ type: 'jsonb', default: () => "'[]'" })
  permissions: string[]
}
