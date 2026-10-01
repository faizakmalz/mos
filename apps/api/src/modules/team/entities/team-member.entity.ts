import { Entity, Column, Index } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'

@Entity('team_members')
export class TeamMemberEntity extends BaseEntity {
  @Column({ name: 'workspace_id', type: 'uuid' })
  @Index()
  workspaceId: string

  @Column({ name: 'team_id', type: 'uuid' })
  @Index()
  teamId: string

  @Column({ name: 'member_id', type: 'uuid' })
  @Index()
  memberId: string
}
