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
import { ProjectService } from './project.service'
import { CreateProjectDto } from './dto/create-project.dto'
import { UpdateProjectDto } from './dto/update-project.dto'
import { UpdateProjectStatusDto } from './dto/update-project-status.dto'
import { AddProjectMemberDto } from './dto/add-project-member.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Projects')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('projects')
export class ProjectController {
  constructor(private readonly projectService: ProjectService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.project.create)
  @ApiOperation({ summary: 'Create project' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateProjectDto,
  ) {
    const project = await this.projectService.create(workspaceId, userId, dto)
    return successResponse(project, 'Project created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.project.read)
  @ApiOperation({ summary: 'List projects' })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'teamId', required: false })
  @ApiQuery({ name: 'search', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @Query('status') status?: string,
    @Query('teamId') teamId?: string,
    @Query('search') search?: string,
  ) {
    const projects = await this.projectService.findAll(workspaceId, { status, teamId, search })
    return successResponse(projects)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.project.read)
  @ApiOperation({ summary: 'Get project' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const project = await this.projectService.findOne(id, workspaceId)
    return successResponse(project)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.project.update)
  @ApiOperation({ summary: 'Update project' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateProjectDto,
  ) {
    const project = await this.projectService.update(id, workspaceId, userId, dto)
    return successResponse(project, 'Project updated')
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.project.status_change)
  @ApiOperation({ summary: 'Update project status' })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateProjectStatusDto,
  ) {
    const project = await this.projectService.updateStatus(id, workspaceId, userId, dto)
    return successResponse(project, 'Status updated')
  }

  @Patch(':id/archive')
  @RequirePermissions(PERMISSIONS.project.archive)
  @ApiOperation({ summary: 'Archive project' })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const project = await this.projectService.archive(id, workspaceId, userId)
    return successResponse(project, 'Project archived')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.project.delete)
  @ApiOperation({ summary: 'Delete project' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.projectService.delete(id, workspaceId, userId)
    return successResponse(null, 'Project deleted')
  }

  @Get(':id/members')
  @RequirePermissions(PERMISSIONS.project.read)
  @ApiOperation({ summary: 'Get project members' })
  async getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const members = await this.projectService.getMembers(id, workspaceId)
    return successResponse(members)
  }

  @Post(':id/members')
  @RequirePermissions(PERMISSIONS.project.member_add)
  @ApiOperation({ summary: 'Add member to project' })
  async addMember(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    const member = await this.projectService.addMember(id, workspaceId, userId, dto)
    return successResponse(member, 'Member added to project')
  }

  @Delete(':id/members/:memberId')
  @RequirePermissions(PERMISSIONS.project.member_remove)
  @ApiOperation({ summary: 'Remove member from project' })
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.projectService.removeMember(id, memberId, workspaceId, userId)
    return successResponse(null, 'Member removed from project')
  }
}
