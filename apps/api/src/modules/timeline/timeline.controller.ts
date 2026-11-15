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
import { TimelineService } from './timeline.service'
import { CreateTimelineEventDto } from './dto/create-timeline-event.dto'
import { UpdateTimelineEventStatusDto } from './dto/update-timeline-event-status.dto'
import { UpdateTimelineEventDto } from './dto/update-timeline-event.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Timeline')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('timeline')
export class TimelineController {
  constructor(private readonly timelineService: TimelineService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.timeline.create)
  @ApiOperation({ summary: 'Create timeline event' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateTimelineEventDto,
  ) {
    const event = await this.timelineService.create(workspaceId, userId, dto)
    return successResponse(event, 'Timeline event created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.timeline.read)
  @ApiOperation({ summary: 'List timeline events' })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'entityId', required: false })
  @ApiQuery({ name: 'eventType', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'fromDate', required: false })
  @ApiQuery({ name: 'toDate', required: false })
  @ApiQuery({ name: 'ownerMemberId', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('eventType') eventType?: string,
    @Query('status') status?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('ownerMemberId') ownerMemberId?: string,
  ) {
    const events = await this.timelineService.findAll(workspaceId, {
      entityType,
      entityId,
      eventType,
      status,
      fromDate,
      toDate,
      ownerMemberId,
    })
    return successResponse(events)
  }

  @Get('upcoming')
  @RequirePermissions(PERMISSIONS.timeline.read)
  @ApiOperation({ summary: 'Get upcoming timeline events (default 30 days)' })
  @ApiQuery({ name: 'days', required: false })
  async getUpcoming(
    @WorkspaceId() workspaceId: string,
    @Query('days') days?: string,
  ) {
    const daysNum = days ? parseInt(days, 10) : 30
    const events = await this.timelineService.getUpcoming(workspaceId, isNaN(daysNum) ? 30 : daysNum)
    return successResponse(events)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.timeline.read)
  @ApiOperation({ summary: 'Get timeline event' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const event = await this.timelineService.findOne(id, workspaceId)
    return successResponse(event)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.timeline.update)
  @ApiOperation({ summary: 'Update timeline event' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTimelineEventDto,
  ) {
    const event = await this.timelineService.update(id, workspaceId, userId, dto)
    return successResponse(event, 'Timeline event updated')
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.timeline.update)
  @ApiOperation({ summary: 'Update timeline event status' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTimelineEventStatusDto,
  ) {
    const event = await this.timelineService.updateStatus(id, workspaceId, userId, dto.status)
    return successResponse(event, 'Status updated')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.timeline.delete)
  @ApiOperation({ summary: 'Delete timeline event' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.timelineService.delete(id, workspaceId, userId)
    return successResponse(null, 'Timeline event deleted')
  }
}
