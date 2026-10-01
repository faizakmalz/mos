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
import { MemberService } from './member.service'
import { InviteMemberDto } from './dto/invite-member.dto'
import { UpdateMemberDto } from './dto/update-member.dto'
import { AcceptInvitationDto } from './dto/accept-invitation.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { NoWorkspaceRequired } from '../../common/auth/decorators/no-workspace-required.decorator'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Members')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('members')
export class MemberController {
  constructor(private readonly memberService: MemberService) {}

  @Post('invite')
  @RequirePermissions(PERMISSIONS.member.invite)
  @ApiOperation({ summary: 'Invite a member' })
  async invite(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: InviteMemberDto,
  ) {
    const result = await this.memberService.invite(workspaceId, userId, dto)
    return successResponse(result, 'Invitation sent')
  }

  @Post('accept-invitation')
  @NoWorkspaceRequired()
  @ApiOperation({ summary: 'Accept invitation' })
  async acceptInvitation(
    @CurrentUser('sub') userId: string,
    @Body() dto: AcceptInvitationDto,
  ) {
    const member = await this.memberService.acceptInvitation(dto.token, userId)
    return successResponse(member, 'Invitation accepted')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.member.read)
  @ApiOperation({ summary: 'List members' })
  async getMembers(@WorkspaceId() workspaceId: string) {
    const members = await this.memberService.getMembers(workspaceId)
    return successResponse(members)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.member.read)
  @ApiOperation({ summary: 'Get member detail (teams, organization, roles, tasks)' })
  async getMember(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const member = await this.memberService.getMemberDetail(id, workspaceId)
    return successResponse(member)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.member.update)
  @ApiOperation({ summary: 'Update member' })
  async updateMember(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    const member = await this.memberService.updateMember(id, workspaceId, userId, dto)
    return successResponse(member, 'Member updated')
  }

  @Patch(':id/suspend')
  @RequirePermissions(PERMISSIONS.member.suspend)
  @ApiOperation({ summary: 'Suspend member' })
  async suspendMember(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const member = await this.memberService.suspendMember(id, workspaceId, userId)
    return successResponse(member, 'Member suspended')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.member.remove)
  @ApiOperation({ summary: 'Remove member' })
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.memberService.removeMember(id, workspaceId, userId)
    return successResponse(null, 'Member removed')
  }

  @Post(':id/roles/:roleId')
  @RequirePermissions(PERMISSIONS.member.role_assign)
  @ApiOperation({ summary: 'Assign role to member' })
  async assignRole(
    @Param('id', ParseUUIDPipe) memberId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const memberRole = await this.memberService.assignRole(memberId, roleId, workspaceId, userId)
    return successResponse(memberRole, 'Role assigned')
  }

  @Delete(':id/roles/:roleId')
  @RequirePermissions(PERMISSIONS.member.role_assign)
  @ApiOperation({ summary: 'Unassign role from member' })
  async unassignRole(
    @Param('id', ParseUUIDPipe) memberId: string,
    @Param('roleId', ParseUUIDPipe) roleId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.memberService.unassignRole(memberId, roleId, workspaceId, userId)
    return successResponse(null, 'Role unassigned')
  }

  @Get(':id/roles')
  @RequirePermissions(PERMISSIONS.member.read)
  @ApiOperation({ summary: 'Get roles assigned to a member' })
  async getMemberRoles(
    @Param('id', ParseUUIDPipe) memberId: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const roles = await this.memberService.getMemberRoles(memberId, workspaceId)
    return successResponse(roles)
  }
}
