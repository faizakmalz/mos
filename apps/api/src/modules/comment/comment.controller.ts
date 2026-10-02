import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { CommentService } from './comment.service'
import { CreateCommentDto } from './dto/create-comment.dto'
import { UpdateCommentDto } from './dto/update-comment.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { MemberContext } from '../../common/auth/decorators/member-context.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Comments')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('comments')
export class CommentController {
  constructor(private readonly commentService: CommentService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.comment.read)
  @ApiOperation({ summary: 'List comments for a task' })
  @ApiQuery({ name: 'taskId', required: true })
  async findByTask(
    @WorkspaceId() workspaceId: string,
    @Query('taskId', ParseUUIDPipe) taskId: string,
  ) {
    const comments = await this.commentService.findByTask(taskId, workspaceId)
    return successResponse(comments)
  }

  @Post()
  @RequirePermissions(PERMISSIONS.comment.create)
  @ApiOperation({ summary: 'Create a comment' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @MemberContext('memberId') memberId: string | null,
    @Body() dto: CreateCommentDto,
  ) {
    const comment = await this.commentService.create(workspaceId, userId, memberId, dto)
    return successResponse(comment, 'Comment created')
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.comment.update)
  @ApiOperation({ summary: 'Update a comment' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateCommentDto,
  ) {
    const comment = await this.commentService.update(id, workspaceId, userId, dto)
    return successResponse(comment, 'Comment updated')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.comment.delete)
  @ApiOperation({ summary: 'Delete a comment' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.commentService.remove(id, workspaceId, userId)
    return successResponse(null, 'Comment deleted')
  }
}