import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('member_roles')
export class MemberRoleEntity extends BaseEntity {
  @Column({ name: 'workspace_id', type: 'uuid' })
  @Index()
  workspaceId: string

  @Column({ name: 'member_id', type: 'uuid' })
  @Index()
  memberId: string

  @Column({ name: 'role_id', type: 'uuid' })
  roleId: string
}
