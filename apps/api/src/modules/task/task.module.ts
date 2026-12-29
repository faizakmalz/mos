import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { TaskController } from './task.controller'
import { TaskService } from './task.service'
import { TaskEntity } from './entities/task.entity'
import { ActivityModule } from '../activity/activity.module'
import { ProjectModule } from '../project/project.module'
import { MemberModule } from '../member/member.module'
import { WorkflowModule } from '../workflow/workflow.module'
import { DocModule } from '../docs/doc.module'
import { NotificationModule } from '../notification/notification.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([TaskEntity]),
    forwardRef(() => ActivityModule),
    forwardRef(() => ProjectModule),
    forwardRef(() => MemberModule),
    forwardRef(() => WorkflowModule),
    forwardRef(() => DocModule),
    forwardRef(() => NotificationModule),
  ],
  controllers: [TaskController],
  providers: [TaskService],
  exports: [TaskService],
})
export class TaskModule {}
