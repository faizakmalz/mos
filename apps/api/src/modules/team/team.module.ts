import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { TeamController } from './team.controller'
import { TeamService } from './team.service'
import { TeamEntity } from './entities/team.entity'
import { TeamMemberEntity } from './entities/team-member.entity'
import { ActivityModule } from '../activity/activity.module'
import { MemberModule } from '../member/member.module'
import { OrganizationModule } from '../organization/organization.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([TeamEntity, TeamMemberEntity]),
    forwardRef(() => ActivityModule),
    forwardRef(() => MemberModule),
    forwardRef(() => OrganizationModule),
  ],
  controllers: [TeamController],
  providers: [TeamService],
  exports: [TeamService],
})
export class TeamModule {}
