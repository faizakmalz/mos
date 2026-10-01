import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('dashboards')
export class DashboardEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar', default: 'workspace' })
  type: string

  @Column({ name: 'owner_id', type: 'uuid', nullable: true })
  @Index()
  ownerId: string | null

  @Column({ name: 'is_default', default: false })
  isDefault: boolean
}
