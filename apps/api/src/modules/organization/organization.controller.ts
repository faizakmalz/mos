import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  ParseUUIDPipe,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger'
import { OrganizationService } from './organization.service'
import { CreateOrganizationDto } from './dto/create-organization.dto'
import { UpdateOrganizationDto } from './dto/update-organization.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Organizations')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('organizations')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.organization.create)
  @ApiOperation({ summary: 'Create organization' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateOrganizationDto,
  ) {
    const org = await this.organizationService.create(workspaceId, userId, dto)
    return successResponse(org, 'Organization created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.organization.read)
  @ApiOperation({ summary: 'List organizations' })
  async findAll(@WorkspaceId() workspaceId: string) {
    const orgs = await this.organizationService.findAll(workspaceId)
    return successResponse(orgs)
  }

  @Get('tree')
  @RequirePermissions(PERMISSIONS.organization.read)
  @ApiOperation({ summary: 'Get organization tree' })
  async getTree(@WorkspaceId() workspaceId: string) {
    const tree = await this.organizationService.getTree(workspaceId)
    return successResponse(tree)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.organization.read)
  @ApiOperation({ summary: 'Get organization' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const org = await this.organizationService.findOne(id, workspaceId)
    return successResponse(org)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.organization.update)
  @ApiOperation({ summary: 'Update organization' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    const org = await this.organizationService.update(id, workspaceId, userId, dto)
    return successResponse(org, 'Organization updated')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.organization.archive)
  @ApiOperation({ summary: 'Archive organization' })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const org = await this.organizationService.archive(id, workspaceId, userId)
    return successResponse(org, 'Organization archived')
  }
}
