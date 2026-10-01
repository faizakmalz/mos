import { Module, forwardRef } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { CommentController } from './comment.controller'
import { CommentService } from './comment.service'
import { TaskCommentEntity } from './entities/task-comment.entity'
import { ActivityModule } from '../activity/activity.module'
import { MemberModule } from '../member/member.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([TaskCommentEntity]),
    forwardRef(() => ActivityModule),
    forwardRef(() => MemberModule),
  ],
  controllers: [CommentController],
  providers: [CommentService],
  exports: [CommentService],
})
export class CommentModule {}