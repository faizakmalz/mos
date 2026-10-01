import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('members')
export class MemberEntity extends WorkspaceScopedEntity {
  @Column({ name: 'profile_id', type: 'uuid' })
  @Index()
  profileId: string

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId: string | null

  @Column({ type: 'varchar', default: 'active' })
  status: string // invited | active | suspended | archived
}
