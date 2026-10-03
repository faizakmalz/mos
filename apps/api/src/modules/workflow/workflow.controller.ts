import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common'
import type { Request } from 'express'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { WorkflowService } from './workflow.service'
import { CreateWorkflowDto } from './dto/create-workflow.dto'
import { UpdateWorkflowDto } from './dto/update-workflow.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'
import { assertBooleanFields } from '../../common/dto/require-boolean-body'

@ApiTags('Workflows')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('workflows')
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.workflow.create)
  @ApiOperation({ summary: 'Create workflow' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateWorkflowDto,
    @Req() req: Request,
  ) {
    // The global ValidationPipe coerces strings to booleans before @IsBoolean
    // runs, so `{ isInitial: "false" }` would arrive as `true`.
    assertBooleanFields(req.body, ['isInitial', 'isFinal'])
    const workflow = await this.workflowService.create(workspaceId, userId, dto)
    return successResponse(workflow, 'Workflow created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.workflow.read)
  @ApiOperation({ summary: 'List workflows' })
  @ApiQuery({ name: 'entityType', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @Query('entityType') entityType?: string,
  ) {
    const workflows = await this.workflowService.findAll(workspaceId, entityType)
    return successResponse(workflows)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.workflow.read)
  @ApiOperation({ summary: 'Get workflow with states' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const workflow = await this.workflowService.findOne(id, workspaceId)
    return successResponse(workflow)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.workflow.update)
  @ApiOperation({ summary: 'Update workflow' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateWorkflowDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isDefault'])
    const workflow = await this.workflowService.update(id, workspaceId, userId, dto)
    return successResponse(workflow, 'Workflow updated')
  }

  @Get(':id/default')
  @RequirePermissions(PERMISSIONS.workflow.read)
  @ApiOperation({ summary: 'Get default workflow for entity type' })
  @ApiQuery({ name: 'entityType', required: true })
  async getDefault(
    @WorkspaceId() workspaceId: string,
    @Query('entityType') entityType: string,
  ) {
    const workflow = await this.workflowService.getDefaultWorkflow(workspaceId, entityType)
    return successResponse(workflow)
  }

  @Get(':id/transitions')
  @RequirePermissions(PERMISSIONS.workflow.read)
  @ApiOperation({ summary: 'Get available transitions from current state' })
  @ApiQuery({ name: 'currentStateId', required: true })
  async getAvailableTransitions(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @Query('currentStateId', ParseUUIDPipe) currentStateId: string,
  ) {
    const states = await this.workflowService.getAvailableTransitions(id, currentStateId, workspaceId)
    return successResponse(states)
  }

  @Get(':id/validate-transition')
  @RequirePermissions(PERMISSIONS.workflow.read)
  @ApiOperation({ summary: 'Validate a state transition' })
  @ApiQuery({ name: 'fromStateId', required: true })
  @ApiQuery({ name: 'toStateId', required: true })
  async validateTransition(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @Query('fromStateId', ParseUUIDPipe) fromStateId: string,
    @Query('toStateId', ParseUUIDPipe) toStateId: string,
  ) {
    const valid = await this.workflowService.validateTransition(id, fromStateId, toStateId, workspaceId)
    return successResponse({ valid })
  }
}
