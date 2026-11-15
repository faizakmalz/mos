import { Controller, Get, Query } from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery } from '@nestjs/swagger'
import { RiskService } from './risk.service'
import { RiskType } from './risk.types'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

/**
 * Read access only, gated on `dashboard.read` rather than a new permission.
 * Permissions are snapshotted per workspace into `roles.permissions`, so adding a
 * constant would 403 every existing member until `npm run roles:sync` ran. Risk
 * signals are the same visibility data the dashboard already exposes, so reusing
 * the permission avoids that footgun. Revisit if risks gain their own role.
 */
@ApiTags('Analytics')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('analytics')
export class RiskController {
  constructor(private readonly riskService: RiskService) {}

  @Get('risks')
  @RequirePermissions(PERMISSIONS.dashboard.read)
  @ApiOperation({
    summary: 'Operational risk signals for the workspace',
    description:
      'Derives overdue, blocked, stalled, overloaded and at-risk signals from tasks, ' +
      'projects, goals and recorded activity. Sorted worst-first.',
  })
  @ApiQuery({
    name: 'types',
    required: false,
    enum: Object.values(RiskType),
    description: 'Comma-separated subset of risk types to return.',
  })
  @ApiQuery({
    name: 'entityId',
    required: false,
    description: 'Restrict to signals about a single entity.',
  })
  async findRisks(
    @WorkspaceId() workspaceId: string,
    @Query('types') types?: string,
    @Query('entityId') entityId?: string,
  ) {
    const requested = types
      ?.split(',')
      .map((t) => t.trim())
      .filter((t): t is RiskType => Object.values(RiskType).includes(t as RiskType))

    const result = await this.riskService.findSignals(
      workspaceId,
      { types: requested?.length ? requested : undefined, entityId },
    )
    // Thresholds travel in `meta` so the client can explain *why* something was
    // flagged without a second round trip.
    return successResponse(result.signals, undefined, {
      count: result.signals.length,
      thresholds: result.thresholds,
    })
  }
}