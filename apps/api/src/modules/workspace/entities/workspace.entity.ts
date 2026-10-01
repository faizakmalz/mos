import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('workspaces')
export class WorkspaceEntity extends BaseEntity {
  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar' })
  @Index({ unique: true })
  slug: string

  @Column({ name: 'logo_url', type: 'varchar', nullable: true })
  logoUrl: string | null

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ type: 'varchar', nullable: true })
  industry: string | null

  @Column({ type: 'varchar', default: 'UTC' })
  timezone: string

  @Column({ type: 'varchar', default: 'en' })
  locale: string

  @Column({ type: 'varchar', default: 'USD' })
  currency: string

  @Column({ type: 'varchar', default: 'active' })
  status: string

  @Column({ type: 'varchar', default: 'free' })
  plan: string
}
