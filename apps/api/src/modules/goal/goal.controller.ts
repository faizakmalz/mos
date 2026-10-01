import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { GoalService } from './goal.service'
import { CreateGoalDto } from './dto/create-goal.dto'
import { UpdateGoalDto } from './dto/update-goal.dto'
import { UpdateGoalProgressDto } from './dto/update-goal-progress.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Goals')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('goals')
export class GoalController {
  constructor(private readonly goalService: GoalService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.goal.create)
  @ApiOperation({ summary: 'Create goal' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateGoalDto,
  ) {
    const goal = await this.goalService.create(workspaceId, userId, dto)
    return successResponse(goal, 'Goal created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.goal.read)
  @ApiOperation({ summary: 'List goals' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'ownerType', required: false })
  @ApiQuery({ name: 'ownerId', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @Query('status') status?: string,
    @Query('ownerType') ownerType?: string,
    @Query('ownerId') ownerId?: string,
  ) {
    const goals = await this.goalService.findAll(workspaceId, { status, ownerType, ownerId })
    return successResponse(goals)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.goal.read)
  @ApiOperation({ summary: 'Get goal' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const goal = await this.goalService.findOne(id, workspaceId)
    return successResponse(goal)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.goal.update)
  @ApiOperation({ summary: 'Update goal' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateGoalDto,
  ) {
    const goal = await this.goalService.update(id, workspaceId, userId, dto)
    return successResponse(goal, 'Goal updated')
  }

  @Patch(':id/progress')
  @RequirePermissions(PERMISSIONS.goal.progress_update)
  @ApiOperation({ summary: 'Update goal progress' })
  async updateProgress(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateGoalProgressDto,
  ) {
    const goal = await this.goalService.updateProgress(id, workspaceId, userId, dto)
    return successResponse(goal, 'Progress updated')
  }

  @Patch(':id/complete')
  @RequirePermissions(PERMISSIONS.goal.complete)
  @ApiOperation({ summary: 'Complete goal' })
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const goal = await this.goalService.complete(id, workspaceId, userId)
    return successResponse(goal, 'Goal completed')
  }

  @Patch(':id/cancel')
  @RequirePermissions(PERMISSIONS.goal.cancel)
  @ApiOperation({ summary: 'Cancel goal' })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const goal = await this.goalService.cancel(id, workspaceId, userId)
    return successResponse(goal, 'Goal cancelled')
  }
}
