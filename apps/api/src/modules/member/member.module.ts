import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { MemberController } from './member.controller'
import { RoleController } from './role.controller'
import { MemberService } from './member.service'
import { MemberEntity } from './entities/member.entity'
import { RoleEntity } from './entities/role.entity'
import { MemberRoleEntity } from './entities/member-role.entity'
import { InvitationEntity } from './entities/invitation.entity'
import { WorkspaceMemberEntity } from '../workspace/entities/workspace-member.entity'
import { ActivityModule } from '../activity/activity.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MemberEntity,
      RoleEntity,
      MemberRoleEntity,
      InvitationEntity,
      WorkspaceMemberEntity,
    ]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [MemberController, RoleController],
  providers: [MemberService],
  exports: [MemberService],
})
export class MemberModule {}
