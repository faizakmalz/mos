import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('ai_messages')
export class AiMessageEntity extends WorkspaceScopedEntity {
  @Column({ name: 'conversation_id', type: 'uuid' })
  @Index()
  conversationId: string

  @Column({ type: 'varchar' })
  role: string // user | assistant | system

  @Column({ type: 'text' })
  content: string

  @Column({ name: 'tokens_used', type: 'int', nullable: true })
  tokensUsed: number | null
}
