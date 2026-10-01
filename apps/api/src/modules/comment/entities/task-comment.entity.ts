import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('task_comments')
export class TaskCommentEntity extends WorkspaceScopedEntity {
  @Column({ name: 'task_id', type: 'uuid' })
  @Index()
  taskId: string

  @Column({ name: 'member_id', type: 'uuid', nullable: true })
  @Index()
  memberId: string | null

  @Column({ type: 'text' })
  content: string
}