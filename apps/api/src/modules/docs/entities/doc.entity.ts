import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

export type DocType = 'docx' | 'xlsx'

@Entity('docs')
export class DocEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  title: string

  @Column({ type: 'varchar', length: 16 })
  type: DocType

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  @Index()
  projectId: string | null

  @Column({ name: 'profile_id', type: 'uuid', nullable: true })
  @Index()
  profileId: string | null

  @Column({ name: 'file_key', type: 'varchar', nullable: true })
  fileKey: string | null

  @Column({ name: 'file_name', type: 'varchar', nullable: true })
  fileName: string | null

  @Column({ name: 'file_size', type: 'int', nullable: true })
  fileSize: number | null

  @Column({ name: 'mime_type', type: 'varchar', nullable: true })
  mimeType: string | null

  @Column({ type: 'int', default: 1 })
  version: number

  @Column({ name: 'content_json', type: 'jsonb', nullable: true })
  content: Record<string, unknown>[] | null

  @Column({ name: 'is_pinned', type: 'boolean', default: false })
  isPinned: boolean

  @Column({ name: 'is_archived', type: 'boolean', default: false })
  isArchived: boolean

  @Column({ type: 'int', default: 0 })
  position: number
}
