import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('teams')
export class TeamEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  name: string

  @Column({ type: 'varchar', nullable: true })
  code: string | null

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  @Index()
  organizationId: string | null

  @Column({ name: 'parent_id', type: 'uuid', nullable: true })
  @Index()
  parentId: string | null

  @Column({ name: 'lead_member_id', type: 'uuid', nullable: true })
  leadMemberId: string | null

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ type: 'varchar', default: 'active' })
  status: string
}
