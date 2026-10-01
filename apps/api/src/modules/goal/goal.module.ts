import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { GoalController } from './goal.controller'
import { GoalService } from './goal.service'
import { GoalEntity } from './entities/goal.entity'
import { ActivityModule } from '../activity/activity.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([GoalEntity]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [GoalController],
  providers: [GoalService],
  exports: [GoalService],
})
export class GoalModule {}
