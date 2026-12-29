import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger'
import { MetricsService } from './metrics.service'
import { DigestService } from './digest.service'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('Dashboards')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('dashboards')
export class DashboardController {
  constructor(
    private readonly metricsService: MetricsService,
    private readonly digestService: DigestService,
  ) {}

  @Post('digest/send')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({ summary: 'Send weekly workspace summary digest email' })
  async sendDigest(@WorkspaceId() workspaceId: string, @CurrentUser('sub') userId: string) {
    const summary = await this.digestService.sendWorkspaceDigest(workspaceId, userId)
    return successResponse(summary, 'Weekly digest dispatched')
  }

  @Get('workspace/metrics')
  @RequirePermissions(PERMISSIONS.dashboard.metrics)
  @ApiOperation({ summary: 'Get workspace-level metrics' })
  async getWorkspaceMetrics(@WorkspaceId() workspaceId: string) {
    const metrics = await this.metricsService.getWorkspaceMetrics(workspaceId)
    return successResponse(metrics)
  }

  @Get('schedule')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({ summary: 'Get unified schedule across tasks, goals, projects, timeline events' })
  async getSchedule(
    @WorkspaceId() workspaceId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
    @Query('assigneeId') assigneeId?: string,
    @Query('projectId') projectId?: string,
  ) {
    const items = await this.metricsService.getSchedule(workspaceId, {
      from,
      to,
      type,
      assigneeId,
      projectId,
    })
    return successResponse(items)
  }

  @Get('project/:id/metrics')
  @RequirePermissions(PERMISSIONS.dashboard.metrics)
  @ApiOperation({ summary: 'Get project metrics' })
  async getProjectMetrics(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const metrics = await this.metricsService.getProjectMetrics(id, workspaceId)
    return successResponse(metrics)
  }

  @Get('team/:id/metrics')
  @RequirePermissions(PERMISSIONS.dashboard.metrics)
  @ApiOperation({ summary: 'Get team metrics' })
  async getTeamMetrics(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const metrics = await this.metricsService.getTeamMetrics(id, workspaceId)
    return successResponse(metrics)
  }

  @Get('team/:id/progress')
  @RequirePermissions(PERMISSIONS.dashboard.metrics)
  @ApiOperation({ summary: 'Get per-member team progress tracker' })
  async getTeamMemberProgress(
    @Param('id', ParseUUIDPipe) teamId: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const progress = await this.metricsService.getTeamMemberProgress(teamId, workspaceId)
    return successResponse(progress)
  }

  @Get('people/overview')
  @RequirePermissions(PERMISSIONS.dashboard.metrics)
  @ApiOperation({ summary: 'Get people overview: teams and members with progress and goals' })
  async getPeopleOverview(@WorkspaceId() workspaceId: string) {
    const overview = await this.metricsService.getPeopleOverview(workspaceId)
    return successResponse(overview)
  }

  @Get('me/metrics')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({ summary: 'Get personal metrics for current user' })
  async getMyMetrics(
    @CurrentUser('sub') userId: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const memberId = await this.resolveMemberId(userId, workspaceId)
    if (!memberId) {
      return successResponse({ assignedTasks: 0, completedTasks: 0, overdueCount: 0 })
    }
    const metrics = await this.metricsService.getMemberMetrics(memberId, workspaceId)
    return successResponse(metrics)
  }

  @Get('me/tasks')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({ summary: 'Get tasks assigned to the current user' })
  async getMyTasks(
    @CurrentUser('sub') userId: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const memberId = await this.resolveMemberId(userId, workspaceId)
    if (!memberId) return successResponse([])
    const tasks = await this.metricsService.getMemberTasks(memberId, workspaceId)
    return successResponse(tasks)
  }

  private async resolveMemberId(userId: string, workspaceId: string): Promise<string | undefined> {
    const memberRepo = (this.metricsService as unknown as {
      dashboardRepo?: { manager?: { query?: (sql: string, params: unknown[]) => Promise<Array<{ id: string }>> } }
    }).dashboardRepo
    if (!memberRepo?.manager?.query) return undefined
    const rows = await memberRepo.manager.query(
      `SELECT id FROM members WHERE profile_id = $1 AND workspace_id = $2 AND status = 'active' AND deleted_at IS NULL LIMIT 1`,
      [userId, workspaceId],
    )
    return rows && rows.length > 0 ? rows[0].id : undefined
  }
}
