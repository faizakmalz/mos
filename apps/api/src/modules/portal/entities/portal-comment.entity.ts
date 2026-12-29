import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

@Entity('portal_comments')
export class PortalCommentEntity extends WorkspaceScopedEntity {
  @Column({ name: 'deliverable_id', type: 'uuid' })
  @Index()
  deliverableId: string

  @Column({ type: 'int', default: 1 })
  version: number

  @Column({ name: 'author_type', type: 'varchar', default: 'client' })
  authorType: 'client' | 'team'

  @Column({ name: 'author_name', type: 'varchar' })
  authorName: string

  @Column({ type: 'text' })
  body: string
}
