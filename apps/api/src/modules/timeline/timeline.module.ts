import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { TimelineController } from './timeline.controller'
import { TimelineService } from './timeline.service'
import { TimelineEventEntity } from './entities/timeline-event.entity'
import { ActivityModule } from '../activity/activity.module'
import { MemberModule } from '../member/member.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([TimelineEventEntity]),
    forwardRef(() => ActivityModule),
    forwardRef(() => MemberModule),
  ],
  controllers: [TimelineController],
  providers: [TimelineService],
  exports: [TimelineService],
})
export class TimelineModule {}
