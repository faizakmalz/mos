import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('workspace_settings')
export class WorkspaceSettingsEntity extends BaseEntity {
  @Column({ name: 'workspace_id', type: 'uuid' })
  @Index({ unique: true })
  workspaceId: string

  @Column({ type: 'varchar', default: 'UTC' })
  timezone: string

  @Column({ type: 'varchar', default: 'en' })
  locale: string

  @Column({ type: 'varchar', default: 'USD' })
  currency: string

  @Column({ name: 'date_format', type: 'varchar', default: 'YYYY-MM-DD' })
  dateFormat: string

  @Column({ name: 'working_days', type: 'jsonb', default: () => "'[1,2,3,4,5]'" })
  workingDays: number[]

  @Column({ name: 'business_hours_start', type: 'varchar', default: '09:00' })
  businessHoursStart: string

  @Column({ name: 'business_hours_end', type: 'varchar', default: '18:00' })
  businessHoursEnd: string

  @Column({ name: 'brand_color', type: 'varchar', nullable: true })
  brandColor: string | null

  @Column({ name: 'enabled_modules', type: 'jsonb', default: () => "'[]'" })
  enabledModules: string[]
}
