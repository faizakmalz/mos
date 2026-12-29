import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common'
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger'
import { PortalService } from './portal.service'
import {
  CreateDeliverableDto,
  CreatePortalLinkDto,
  UpdateDeliverableDto,
} from './dto/portal.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Portal')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('projects/:projectId/portal')
export class PortalController {
  constructor(private readonly portalService: PortalService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.portal.read)
  @ApiOperation({ summary: 'Get client portal config, deliverables, and approval history' })
  async getProjectPortal(
    @WorkspaceId() workspaceId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ) {
    const data = await this.portalService.getProjectPortal(workspaceId, projectId)
    return successResponse(data)
  }

  @Post('link')
  @RequirePermissions(PERMISSIONS.portal.manage)
  @ApiOperation({ summary: 'Create or rotate client portal magic link' })
  async createOrRotateLink(
    @WorkspaceId() workspaceId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreatePortalLinkDto,
  ) {
    const link = await this.portalService.createOrRotateLink(workspaceId, projectId, userId, dto)
    return successResponse(link, 'Portal link generated')
  }

  @Delete('link')
  @RequirePermissions(PERMISSIONS.portal.manage)
  @ApiOperation({ summary: 'Revoke active client portal magic link' })
  async revokeLink(
    @WorkspaceId() workspaceId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.portalService.revokeLink(workspaceId, projectId, userId)
    return successResponse(null, 'Portal link revoked')
  }

  @Post('deliverables')
  @RequirePermissions(PERMISSIONS.portal.manage)
  @ApiOperation({ summary: 'Add a deliverable for client review/approval' })
  async createDeliverable(
    @WorkspaceId() workspaceId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDeliverableDto,
  ) {
    const deliverable = await this.portalService.createDeliverable(
      workspaceId,
      projectId,
      userId,
      dto,
    )
    return successResponse(deliverable, 'Deliverable added')
  }

  @Patch('deliverables/:deliverableId')
  @RequirePermissions(PERMISSIONS.portal.manage)
  @ApiOperation({ summary: 'Update deliverable or bump version' })
  async updateDeliverable(
    @WorkspaceId() workspaceId: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Param('deliverableId', ParseUUIDPipe) deliverableId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateDeliverableDto,
  ) {
    const deliverable = await this.portalService.updateDeliverable(
      workspaceId,
      projectId,
      deliverableId,
      userId,
      dto,
    )
    return successResponse(deliverable, 'Deliverable updated')
  }
}
