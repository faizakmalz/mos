import { Entity, Column, Index } from 'typeorm'
import { WorkspaceScopedEntity } from '../../../common/entities/base.entity'

export type NoteBlock = {
  type: string
  attrs?: Record<string, unknown>
  content?: NoteBlock[]
  text?: string
  checked?: boolean
}

@Entity('notes')
export class NoteEntity extends WorkspaceScopedEntity {
  @Column({ type: 'varchar' })
  title: string

  @Column({ name: 'project_id', type: 'uuid', nullable: true })
  @Index()
  projectId: string | null

  @Column({ name: 'profile_id', type: 'uuid', nullable: true })
  @Index()
  profileId: string | null

  @Column({ name: 'content_json', type: 'jsonb', nullable: true })
  content: NoteBlock[] | null

  @Column({ type: 'varchar', nullable: true })
  icon: string | null

  @Column({ type: 'varchar', nullable: true })
  color: string | null

  @Column({ name: 'is_pinned', type: 'boolean', default: false })
  isPinned: boolean

  @Column({ name: 'is_archived', type: 'boolean', default: false })
  isArchived: boolean

  @Column({ type: 'int', default: 0 })
  position: number
}
