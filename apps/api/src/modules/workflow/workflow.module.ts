import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { WorkflowController } from './workflow.controller'
import { WorkflowService } from './workflow.service'
import { WorkflowEntity } from './entities/workflow.entity'
import { WorkflowStateEntity } from './entities/workflow-state.entity'
import { WorkflowTransitionEntity } from './entities/workflow-transition.entity'
import { ActivityModule } from '../activity/activity.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([WorkflowEntity, WorkflowStateEntity, WorkflowTransitionEntity]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [WorkflowController],
  providers: [WorkflowService],
  exports: [WorkflowService],
})
export class WorkflowModule {}
