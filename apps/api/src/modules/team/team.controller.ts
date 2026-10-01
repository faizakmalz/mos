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
import { TeamService } from './team.service'
import { CreateTeamDto } from './dto/create-team.dto'
import { UpdateTeamDto } from './dto/update-team.dto'
import { AddTeamMemberDto } from './dto/add-team-member.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Teams')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('teams')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.team.create)
  @ApiOperation({ summary: 'Create team' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateTeamDto,
  ) {
    const team = await this.teamService.create(workspaceId, userId, dto)
    return successResponse(team, 'Team created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.team.read)
  @ApiOperation({ summary: 'List teams' })
  async findAll(@WorkspaceId() workspaceId: string) {
    const teams = await this.teamService.findAll(workspaceId)
    return successResponse(teams)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.team.read)
  @ApiOperation({ summary: 'Get team' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const team = await this.teamService.findOne(id, workspaceId)
    return successResponse(team)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.team.update)
  @ApiOperation({ summary: 'Update team' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateTeamDto,
  ) {
    const team = await this.teamService.update(id, workspaceId, userId, dto)
    return successResponse(team, 'Team updated')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.team.archive)
  @ApiOperation({ summary: 'Archive team' })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const team = await this.teamService.archive(id, workspaceId, userId)
    return successResponse(team, 'Team archived')
  }

  @Get(':id/members')
  @RequirePermissions(PERMISSIONS.team.read)
  @ApiOperation({ summary: 'Get team members' })
  async getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const members = await this.teamService.getMembers(id, workspaceId)
    return successResponse(members)
  }

  @Post(':id/members')
  @RequirePermissions(PERMISSIONS.team.member_add)
  @ApiOperation({ summary: 'Add member to team' })
  async addMember(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: AddTeamMemberDto,
  ) {
    const member = await this.teamService.addMember(id, workspaceId, userId, dto)
    return successResponse(member, 'Member added to team')
  }

  @Delete(':id/members/:memberId')
  @RequirePermissions(PERMISSIONS.team.member_remove)
  @ApiOperation({ summary: 'Remove member from team' })
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.teamService.removeMember(id, memberId, workspaceId, userId)
    return successResponse(null, 'Member removed from team')
  }
}
