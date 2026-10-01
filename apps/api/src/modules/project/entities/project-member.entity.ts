import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('project_members')
export class ProjectMemberEntity extends BaseEntity {
  @Column({ name: 'workspace_id', type: 'uuid' })
  @Index()
  workspaceId: string

  @Column({ name: 'project_id', type: 'uuid' })
  @Index()
  projectId: string

  @Column({ name: 'member_id', type: 'uuid' })
  @Index()
  memberId: string

  @Column({ type: 'varchar', default: 'member' })
  role: string // owner | member
}
