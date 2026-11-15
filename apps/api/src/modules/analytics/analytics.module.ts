import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { RiskController } from './risk.controller'
import { RiskService } from './risk.service'
import { TaskEntity } from '../task/entities/task.entity'
import { ProjectEntity } from '../project/entities/project.entity'
import { GoalEntity } from '../goal/entities/goal.entity'
import { ActivityEntity } from '../activity/entities/activity.entity'

@Module({
  imports: [TypeOrmModule.forFeature([TaskEntity, ProjectEntity, GoalEntity, ActivityEntity])],
  controllers: [RiskController],
  providers: [RiskService],
  exports: [RiskService],
})
export class AnalyticsModule {}