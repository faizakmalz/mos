import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { NotificationService } from './notification.service'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { MemberContext } from '../../common/auth/decorators/member-context.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Notifications')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.task.read)
  @ApiOperation({ summary: 'List notifications for current member' })
  @ApiQuery({ name: 'unreadOnly', required: false, type: Boolean })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async findMine(
    @WorkspaceId() workspaceId: string,
    @MemberContext('memberId') memberId: string | null,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('limit') limit?: string,
  ) {
    if (!memberId) {
      return successResponse({ items: [], unreadCount: 0 })
    }
    const parsedLimit = limit ? parseInt(limit, 10) : undefined
    const data = await this.notificationService.findForMember(workspaceId, memberId, {
      unreadOnly: unreadOnly === 'true' || unreadOnly === '1',
      limit: Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    })
    return successResponse(data)
  }

  @Patch(':id/read')
  @RequirePermissions(PERMISSIONS.task.read)
  @ApiOperation({ summary: 'Mark a notification as read' })
  async markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @MemberContext('memberId') memberId: string | null,
  ) {
    if (!memberId) {
      throw new NotFoundException('Notification not found')
    }
    const notification = await this.notificationService.markRead(id, workspaceId, memberId)
    return successResponse(notification, 'Notification marked as read')
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.task.read)
  @ApiOperation({ summary: 'Mark all notifications for current member as read' })
  async markAllRead(
    @WorkspaceId() workspaceId: string,
    @MemberContext('memberId') memberId: string | null,
  ) {
    if (!memberId) {
      return successResponse({ updated: 0 })
    }
    const res = await this.notificationService.markAllRead(workspaceId, memberId)
    return successResponse(res, 'All notifications marked as read')
  }
}
