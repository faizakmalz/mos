import { Entity, Column, Index, OneToOne, JoinColumn } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'
import { UserEntity } from './user.entity'

@Entity('profiles')
export class ProfileEntity extends BaseEntity {
  @Column({ name: 'user_id', type: 'uuid' })
  @Index({ unique: true })
  userId: string

  @Column({ type: 'varchar' })
  name: string

  @Column({ name: 'avatar_url', type: 'varchar', nullable: true })
  avatarUrl: string | null

  @Column({ type: 'varchar', nullable: true })
  bio: string | null

  @Column({ type: 'varchar', default: 'UTC' })
  timezone: string

  @Column({ type: 'varchar', default: 'en' })
  locale: string

  @OneToOne(() => UserEntity, (user) => user.profile)
  @JoinColumn({ name: 'user_id' })
  user: UserEntity
}
