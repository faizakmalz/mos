import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('workspace_members')
export class WorkspaceMemberEntity extends BaseEntity {
  @Column({ name: 'workspace_id', type: 'uuid' })
  @Index()
  workspaceId: string

  @Column({ name: 'user_id', type: 'uuid' })
  @Index()
  userId: string

  @Column({ type: 'varchar', default: 'active' })
  status: string // invited | active | suspended | archived

  @Column({ type: 'varchar', default: 'member' })
  role: string // owner | admin | member
}
