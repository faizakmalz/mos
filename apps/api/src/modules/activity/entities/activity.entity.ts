import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('activities')
export class ActivityEntity extends WorkspaceScopedEntity {
  @Column({ name: 'actor_id', type: 'uuid', nullable: true })
  actorId: string | null

  @Column({ name: 'entity_type', type: 'varchar' })
  @Index()
  entityType: string

  @Column({ name: 'entity_id', type: 'uuid' })
  @Index()
  entityId: string

  @Column({ type: 'varchar' })
  event: string

  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, unknown> | object | null
}
