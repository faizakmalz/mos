import {
  Controller,
  Get,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { ActivityService } from './activity.service'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Activities')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('activities')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get('workspace')
  @RequirePermissions(PERMISSIONS.activity.read)
  @ApiOperation({ summary: 'Get workspace activity timeline' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getWorkspaceTimeline(
    @WorkspaceId() workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.activityService.findByWorkspace(workspaceId, { page: Number(page), limit: Number(limit) })
    return successResponse(result)
  }

  @Get('entity/:type/:id')
  @RequirePermissions(PERMISSIONS.activity.read)
  @ApiOperation({ summary: 'Get entity activity timeline' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getEntityTimeline(
    @Param('type') entityType: string,
    @Param('id', ParseUUIDPipe) entityId: string,
    @WorkspaceId() workspaceId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const result = await this.activityService.findByEntity(workspaceId, entityType, entityId, {
      page: Number(page),
      limit: Number(limit),
    })
    return successResponse(result)
  }
}
