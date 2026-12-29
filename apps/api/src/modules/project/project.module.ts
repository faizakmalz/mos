import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ProjectController } from './project.controller'
import { ProjectService } from './project.service'
import { ProjectEntity } from './entities/project.entity'
import { ProjectMemberEntity } from './entities/project-member.entity'
import { ActivityModule } from '../activity/activity.module'
import { MemberModule } from '../member/member.module'
import { TeamModule } from '../team/team.module'
import { WorkflowModule } from '../workflow/workflow.module'
import { DocModule } from '../docs/doc.module'
import { GoalModule } from '../goal/goal.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([ProjectEntity, ProjectMemberEntity]),
    forwardRef(() => ActivityModule),
    forwardRef(() => MemberModule),
    forwardRef(() => TeamModule),
    forwardRef(() => WorkflowModule),
    forwardRef(() => DocModule),
    forwardRef(() => GoalModule),
  ],
  controllers: [ProjectController],
  providers: [ProjectService],
  exports: [ProjectService],
})
export class ProjectModule {}
