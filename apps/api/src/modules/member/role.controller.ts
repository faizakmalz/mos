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
import { CreateRoleDto } from './dto/create-role.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Roles')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('roles')
export class RoleController {
  constructor(private readonly memberService: MemberService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.role.read)
  @ApiOperation({ summary: 'List roles' })
  async getRoles(@WorkspaceId() workspaceId: string) {
    const roles = await this.memberService.getRoles(workspaceId)
    return successResponse(roles)
  }

  @Post()
  @RequirePermissions(PERMISSIONS.role.create)
  @ApiOperation({ summary: 'Create role' })
  async createRole(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateRoleDto,
  ) {
    const role = await this.memberService.createRole(workspaceId, userId, dto)
    return successResponse(role, 'Role created')
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.role.update)
  @ApiOperation({ summary: 'Update role (name, description, permissions)' })
  async updateRole(
    @Param('id', ParseUUIDPipe) roleId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateRoleDto,
  ) {
    const role = await this.memberService.updateRole(roleId, workspaceId, userId, dto)
    return successResponse(role, 'Role updated')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.role.delete)
  @ApiOperation({ summary: 'Delete role (custom roles only — cannot delete system roles)' })
  async deleteRole(
    @Param('id', ParseUUIDPipe) roleId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.memberService.deleteRole(roleId, workspaceId, userId)
    return successResponse(null, 'Role deleted')
  }
}
