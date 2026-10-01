import { Entity, Column, Index, OneToOne } from 'typeorm'
import { BaseEntity } from '../../../common/entities/base.entity'
import { ProfileEntity } from './profile.entity'

@Entity('users')
export class UserEntity extends BaseEntity {
  @Column({ type: 'varchar', unique: true })
  @Index()
  email: string

  @Column({ name: 'password_hash', type: 'varchar' })
  passwordHash: string

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null

  @Column({ name: 'email_verification_token', type: 'varchar', nullable: true })
  emailVerificationToken: string | null

  @Column({ name: 'password_reset_token', type: 'varchar', nullable: true })
  passwordResetToken: string | null

  @Column({ name: 'password_reset_expires_at', type: 'timestamptz', nullable: true })
  passwordResetExpiresAt: Date | null

  @Column({ type: 'varchar', default: 'active' })
  status: string

  @OneToOne(() => ProfileEntity, (profile) => profile.user)
  profile: ProfileEntity
}
