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
  Req,
} from '@nestjs/common'
import type { Request } from 'express'
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiHeader,
  ApiQuery,
  ApiCreatedResponse,
} from '@nestjs/swagger'
import { WorkflowService } from './workflow.service'
import { CreateWorkflowDto } from './dto/create-workflow.dto'
import { UpdateWorkflowDto } from './dto/update-workflow.dto'
import { CreateWorkflowStateDto } from './dto/create-workflow-state.dto'
import { UpdateWorkflowStateDto } from './dto/update-workflow-state.dto'
import { CreateWorkflowTransitionDto } from './dto/create-workflow-transition.dto'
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

  @Post(':id/states')
  @RequirePermissions(PERMISSIONS.workflow.update)
  @ApiOperation({ summary: 'Add a state to a workflow' })
  @ApiCreatedResponse({ description: 'State created' })
  async addState(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateWorkflowStateDto,
    @Req() req: Request,
  ) {
    // See WorkflowController.create: implicit conversion runs before @IsBoolean.
    assertBooleanFields(req.body, ['isInitial', 'isFinal'])
    const state = await this.workflowService.addState(id, workspaceId, userId, dto)
    return successResponse(state, 'Workflow state added')
  }

  @Patch(':id/states/:stateId')
  @RequirePermissions(PERMISSIONS.workflow.update)
  @ApiOperation({ summary: 'Update a workflow state (name, color, category, order)' })
  async updateState(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('stateId', ParseUUIDPipe) stateId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateWorkflowStateDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isInitial', 'isFinal'])
    const state = await this.workflowService.updateState(id, stateId, workspaceId, userId, dto)
    return successResponse(state, 'Workflow state updated')
  }

  @Post(':id/transitions')
  @RequirePermissions(PERMISSIONS.workflow.update)
  @ApiOperation({ summary: 'Add a transition between two workflow states' })
  @ApiCreatedResponse({ description: 'Transition created' })
  async addTransition(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateWorkflowTransitionDto,
  ) {
    const transition = await this.workflowService.addTransition(id, workspaceId, userId, dto)
    return successResponse(transition, 'Workflow transition added')
  }

  @Delete(':id/states/:stateId')
  @RequirePermissions(PERMISSIONS.workflow.update)
  @ApiOperation({
    summary: 'Remove a workflow state',
    description:
      'Also removes every transition that referenced the state, so no dangling transition is left behind.',
  })
  async removeState(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('stateId', ParseUUIDPipe) stateId: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.workflowService.removeState(id, stateId, workspaceId, userId)
    return successResponse({ id: stateId }, 'Workflow state removed')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.workflow.delete)
  @ApiOperation({
    summary: 'Delete a workflow',
    description: 'Soft-deletes the workflow together with its states and transitions.',
  })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.workflowService.remove(id, workspaceId, userId)
    return successResponse({ id }, 'Workflow deleted')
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
