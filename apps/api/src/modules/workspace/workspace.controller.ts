import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  ParseUUIDPipe,
  ForbiddenException,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { WorkspaceService } from './workspace.service'
import { CreateWorkspaceDto } from './dto/create-workspace.dto'
import { UpdateWorkspaceDto } from './dto/update-workspace.dto'
import { UpdateSettingsDto } from './dto/update-settings.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { NoWorkspaceRequired } from '../../common/auth/decorators/no-workspace-required.decorator'
import { successResponse } from '../../common/responses/response.helper'

/**
 * Workspace routes.
 *
 * `:id` routes assert membership (or manager status) against the id in the path
 * itself. They deliberately do not rely on the ambient X-Workspace-ID context:
 * TenantMiddleware prefers the header, so a caller who is a member of workspace
 * A could otherwise send `X-Workspace-ID: A` with `/workspaces/B` and have the
 * guard chain verify membership in A while the handler returned B.
 *
 * @NoWorkspaceRequired() is retained only where having no workspace context is
 * legitimate: creating a workspace, and listing the workspaces you belong to.
 */
@ApiTags('Workspaces')
@ApiBearerAuth()
@Controller('workspaces')
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Post()
  @NoWorkspaceRequired()
  @ApiOperation({ summary: 'Create a new workspace' })
  async create(
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateWorkspaceDto,
  ) {
    const workspace = await this.workspaceService.create(userId, dto)
    return successResponse(workspace, 'Workspace created')
  }

  @Get()
  @NoWorkspaceRequired()
  @ApiOperation({ summary: 'List my workspaces' })
  async findAll(@CurrentUser('sub') userId: string) {
    const workspaces = await this.workspaceService.findAll(userId)
    return successResponse(workspaces)
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get workspace by ID' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.assertMember(id, userId)
    const workspace = await this.workspaceService.findOne(id)
    return successResponse(workspace)
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update workspace' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    await this.assertManager(id, userId)
    const workspace = await this.workspaceService.update(id, userId, dto)
    return successResponse(workspace, 'Workspace updated')
  }

  @Get(':id/settings')
  @ApiOperation({ summary: 'Get workspace settings' })
  async getSettings(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.assertMember(id, userId)
    const settings = await this.workspaceService.getSettings(id)
    return successResponse(settings)
  }

  @Patch(':id/settings')
  @ApiOperation({ summary: 'Update workspace settings' })
  async updateSettings(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateSettingsDto,
  ) {
    await this.assertManager(id, userId)
    const settings = await this.workspaceService.updateSettings(id, dto)
    return successResponse(settings, 'Settings updated')
  }

  @Get(':id/members')
  @ApiOperation({ summary: 'List workspace members' })
  async getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.assertMember(id, userId)
    const members = await this.workspaceService.getMembers(id)
    return successResponse(members)
  }

  @Get(':id/usage')
  @ApiOperation({ summary: 'Get workspace plan limits and current usage' })
  async getUsage(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.assertMember(id, userId)
    const usage = await this.workspaceService.getUsage(id)
    return successResponse(usage)
  }

  private async assertMember(workspaceId: string, userId: string) {
    const isMember = await this.workspaceService.isMember(workspaceId, userId)
    if (!isMember) {
      throw new ForbiddenException('You do not have access to this workspace')
    }
  }

  private async assertManager(workspaceId: string, userId: string) {
    const canManage = await this.workspaceService.canManage(workspaceId, userId)
    if (!canManage) {
      throw new ForbiddenException('Only workspace admins can make this change')
    }
  }
}
