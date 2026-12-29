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
  Res,
} from '@nestjs/common'
import type { Response } from 'express'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { TaskService } from './task.service'
import { CreateTaskDto } from './dto/create-task.dto'
import { UpdateTaskDto } from './dto/update-task.dto'
import { MoveTaskDto } from './dto/move-task.dto'
import { UpdateTaskStatusDto } from './dto/update-task-status.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import {
  resolvePagination,
  setPaginationHeaders,
} from '../../common/pagination/list-pagination'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Tasks')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('tasks')
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.task.create)
  @ApiOperation({ summary: 'Create task' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateTaskDto,
  ) {
    const task = await this.taskService.create(workspaceId, userId, dto)
    return successResponse(task, 'Task created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.task.read)
  @ApiOperation({ summary: 'List tasks' })
  @ApiQuery({ name: 'projectId', required: false })
  @ApiQuery({ name: 'teamId', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'assigneeId', required: false })
  @ApiQuery({ name: 'reviewerId', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'limit', required: false, description: 'Max rows (default 100, max 200)' })
  @ApiQuery({ name: 'offset', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @Query('projectId', new ParseUUIDPipe({ optional: true })) projectId?: string,
    @Query('teamId', new ParseUUIDPipe({ optional: true })) teamId?: string,
    @Query('status') status?: string,
    @Query('assigneeId', new ParseUUIDPipe({ optional: true })) assigneeId?: string,
    @Query('reviewerId', new ParseUUIDPipe({ optional: true })) reviewerId?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const pagination = resolvePagination(limit, offset)
    const { items, total } = await this.taskService.findAll(
      workspaceId,
      projectId,
      { status, assigneeId, reviewerId, teamId, search },
      pagination,
    )
    if (res) setPaginationHeaders(res, pagination, total)
    return successResponse(items)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.task.read)
  @ApiOperation({ summary: 'Get task' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const task = await this.taskService.findOne(id, workspaceId)
    return successResponse(task)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.task.update)
  @ApiOperation({ summary: 'Update task' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    const task = await this.taskService.update(id, workspaceId, userId, dto)
    return successResponse(task, 'Task updated')
  }

  @Patch(':id/move')
  @RequirePermissions(PERMISSIONS.task.move)
  @ApiOperation({ summary: 'Move task (change status/position)' })
  async move(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: MoveTaskDto,
  ) {
    const task = await this.taskService.move(id, workspaceId, userId, {
      status: dto.status,
      workflowStateId: dto.workflowStateId,
      position: dto.position,
    })
    return successResponse(task, 'Task moved')
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.task.status_change)
  @ApiOperation({ summary: 'Update task status' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    const task = await this.taskService.updateStatus(id, workspaceId, userId, dto)
    return successResponse(task, 'Status updated')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.task.delete)
  @ApiOperation({ summary: 'Delete task' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.taskService.delete(id, workspaceId, userId)
    return successResponse(null, 'Task deleted')
  }

  @Get(':id/subtasks')
  @RequirePermissions(PERMISSIONS.task.read)
  @ApiOperation({ summary: 'Get subtasks' })
  async getSubtasks(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const subtasks = await this.taskService.getSubtasks(id, workspaceId)
    return successResponse(subtasks)
  }
}
