import {
  Injectable,
  NotFoundException,
  Inject,
  forwardRef,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { TaskCommentEntity } from './entities/task-comment.entity'
import type { CreateCommentDto } from './dto/create-comment.dto'
import type { UpdateCommentDto } from './dto/update-comment.dto'
import { ActivityService } from '../activity/activity.service'
import { MemberService } from '../member/member.service'

export interface CommentWithAuthor extends TaskCommentEntity {
  author?: { id: string; profileId: string; name: string | null; avatarUrl: string | null } | null
}

@Injectable()
export class CommentService {
  constructor(
    @InjectRepository(TaskCommentEntity)
    private readonly commentRepo: Repository<TaskCommentEntity>,
    @Inject(forwardRef(() => ActivityService))
    private readonly activityService: ActivityService,
    @Inject(forwardRef(() => MemberService))
    private readonly memberService: MemberService,
  ) {}

  private async enrich(comments: TaskCommentEntity[]): Promise<CommentWithAuthor[]> {
    if (!comments.length) return []
    const memberIds = comments.map((c) => c.memberId)
    const detailMap = await this.memberService.getMembersDetail(memberIds, comments[0].workspaceId)
    return comments.map((c) => ({
      ...c,
      author: c.memberId ? (detailMap.get(c.memberId) ?? null) : null,
    }))
  }

  async findByTask(taskId: string, workspaceId: string): Promise<CommentWithAuthor[]> {
    const comments = await this.commentRepo.find({
      where: { taskId, workspaceId },
      order: { createdAt: 'ASC' },
    })
    return this.enrich(comments)
  }

  async create(
    workspaceId: string,
    userId: string,
    memberId: string | null,
    dto: CreateCommentDto,
  ): Promise<CommentWithAuthor> {
    const comment = this.commentRepo.create({
      workspaceId,
      createdBy: userId,
      taskId: dto.taskId,
      memberId,
      content: dto.content,
    })
    await this.commentRepo.save(comment)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: dto.taskId,
      event: 'task.commented',
      payload: { commentId: comment.id },
    })

    return (await this.enrich([comment]))[0]
  }

  async update(
    id: string,
    workspaceId: string,
    userId: string,
    dto: UpdateCommentDto,
  ): Promise<CommentWithAuthor> {
    const comment = await this.findOne(id, workspaceId)
    Object.assign(comment, { ...dto, updatedBy: userId })
    await this.commentRepo.save(comment)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: comment.taskId,
      event: 'task.comment_updated',
      payload: { commentId: comment.id },
    })

    return (await this.enrich([comment]))[0]
  }

  async remove(id: string, workspaceId: string, userId: string): Promise<void> {
    const comment = await this.findOne(id, workspaceId)
    await this.commentRepo.softRemove(comment)

    await this.activityService.log({
      workspaceId,
      actorId: userId,
      entityType: 'task',
      entityId: comment.taskId,
      event: 'task.comment_deleted',
      payload: { commentId: comment.id },
    })
  }

  private async findOne(id: string, workspaceId: string): Promise<TaskCommentEntity> {
    const comment = await this.commentRepo.findOne({ where: { id, workspaceId } })
    if (!comment) throw new NotFoundException('Comment not found')
    return comment
  }
}