import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('ai_conversations')
export class AiConversationEntity extends WorkspaceScopedEntity {
  @Column({ name: 'member_id', type: 'uuid' })
  @Index()
  memberId: string

  @Column({ type: 'varchar', nullable: true })
  title: string | null

  @Column({ name: 'context_type', type: 'varchar', default: 'workspace' })
  contextType: string

  @Column({ name: 'context_id', type: 'uuid', nullable: true })
  contextId: string | null
}
