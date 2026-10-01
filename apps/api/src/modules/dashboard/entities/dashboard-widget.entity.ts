import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('dashboard_widgets')
export class DashboardWidgetEntity extends WorkspaceScopedEntity {
  @Column({ name: 'dashboard_id', type: 'uuid' })
  @Index()
  dashboardId: string

  @Column({ type: 'varchar' })
  type: string

  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'jsonb', default: () => "'{}'" })
  config: Record<string, unknown>

  @Column({ name: 'position_x', type: 'int', default: 0 })
  positionX: number

  @Column({ name: 'position_y', type: 'int', default: 0 })
  positionY: number

  @Column({ type: 'int', default: 2 })
  width: number

  @Column({ type: 'int', default: 2 })
  height: number
}
