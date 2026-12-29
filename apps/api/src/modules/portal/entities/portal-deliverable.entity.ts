import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

export type PortalDeliverableStatus =
  | 'draft'
  | 'review'
  | 'revision_requested'
  | 'approved'
  | 'done'

@Entity('portal_deliverables')
export class PortalDeliverableEntity extends WorkspaceScopedEntity {
  @Column({ name: 'portal_link_id', type: 'uuid' })
  @Index()
  portalLinkId: string

  @Column({ name: 'project_id', type: 'uuid' })
  @Index()
  projectId: string

  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'text', nullable: true })
  description: string | null

  @Column({ name: 'file_url', type: 'varchar', nullable: true })
  fileUrl: string | null

  @Column({ name: 'doc_id', type: 'uuid', nullable: true })
  docId: string | null

  @Column({ type: 'int', default: 1 })
  version: number

  @Column({ type: 'varchar', default: 'review' })
  status: PortalDeliverableStatus

  @Column({ name: 'client_note', type: 'text', nullable: true })
  clientNote: string | null

  @Column({ name: 'acted_at', type: 'timestamptz', nullable: true })
  actedAt: Date | null

  @Column({ name: 'acted_by_label', type: 'varchar', nullable: true })
  actedByLabel: string | null
}
