import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { UserEntity } from './entities/user.entity'
import { ProfileEntity } from './entities/profile.entity'
import { SessionEntity } from './entities/session.entity'

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, ProfileEntity, SessionEntity])],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class IdentityModule {}
