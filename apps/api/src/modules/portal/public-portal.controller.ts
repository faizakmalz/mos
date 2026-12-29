import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import type { Request, Response } from 'express'
import { PortalService } from './portal.service'
import { RespondDeliverableDto, VerifyPortalPinDto } from './dto/portal.dto'
import { Public } from '../../common/auth/decorators/public.decorator'
import { NoWorkspaceRequired } from '../../common/auth/decorators/no-workspace-required.decorator'
import { extractCookie } from '../../common/auth/cookie.util'
import { successResponse } from '../../common/responses/response.helper'

const PORTAL_SESSION_COOKIE = 'mos_portal_session'

@ApiTags('Public Portal')
@Public()
@NoWorkspaceRequired()
@Controller('portal')
export class PublicPortalController {
  constructor(private readonly portalService: PortalService) {}

  private resolveSessionToken(req: Request): string | null {
    const headerVal = req.headers['x-portal-session']
    if (typeof headerVal === 'string' && headerVal.trim()) return headerVal.trim()
    return extractCookie(req, PORTAL_SESSION_COOKIE)
  }

  @Get(':token')
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Get public client portal view by magic token' })
  async getPublicPortal(@Param('token') token: string, @Req() req: Request) {
    const data = await this.portalService.getPublicPortal(token, this.resolveSessionToken(req))
    return successResponse(data)
  }

  @Post(':token/verify-pin')
  @Throttle({ long: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify 4-digit client portal PIN (rate-limited)' })
  async verifyPin(
    @Param('token') token: string,
    @Body() dto: VerifyPortalPinDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { portalSession, portal } = await this.portalService.verifyPin(token, dto.pin)
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https'
    res.cookie(PORTAL_SESSION_COOKIE, portalSession, {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax',
      path: '/',
      maxAge: 12 * 60 * 60 * 1000,
    })
    return successResponse({ portalSession, portal }, 'PIN verified')
  }

  @Post(':token/deliverables/:deliverableId/respond')
  @Throttle({ long: { limit: 20, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve or request revision on a portal deliverable' })
  async respond(
    @Param('token') token: string,
    @Param('deliverableId', ParseUUIDPipe) deliverableId: string,
    @Body() dto: RespondDeliverableDto,
    @Req() req: Request,
  ) {
    const result = await this.portalService.respondToDeliverable(
      token,
      deliverableId,
      dto,
      this.resolveSessionToken(req),
    )
    return successResponse(result, 'Response recorded')
  }
}
