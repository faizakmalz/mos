import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Req,
  Res,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { Request, Response } from 'express'
import { AuthService } from './auth.service'
import { RegisterDto } from './dto/register.dto'
import { LoginDto } from './dto/login.dto'
import { UpdateProfileDto } from './dto/update-profile.dto'
import { ForgotPasswordDto, ResetPasswordDto } from './dto/forgot-password.dto'
import { Public } from '../../common/auth/decorators/public.decorator'
import { NoWorkspaceRequired } from '../../common/auth/decorators/no-workspace-required.decorator'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { JwtRefreshGuard } from '../../common/auth/guards/jwt-refresh.guard'
import { extractCookie } from '../../common/auth/cookie.util'
import { successResponse } from '../../common/responses/response.helper'
import type { JwtPayload } from '../../common/auth/interfaces/jwt-payload.interface'

const ACCESS_COOKIE = 'mos_access_token'
const REFRESH_COOKIE = 'mos_refresh_token'

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setAuthCookies(
    req: Request,
    res: Response,
    tokens: { accessToken: string; refreshToken: string },
  ) {
    const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https'
    const baseOpts = {
      httpOnly: true,
      secure: isHttps,
      sameSite: 'lax' as const,
      path: '/',
    }
    res.cookie(ACCESS_COOKIE, tokens.accessToken, {
      ...baseOpts,
      maxAge: 15 * 60 * 1000,
    })
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...baseOpts,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
  }

  @Post('register')
  @Public()
  @Throttle({ long: { limit: 25, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new account' })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto, req.headers['user-agent'], req.ip)
    this.setAuthCookies(req, res, result.tokens)
    return successResponse(result, 'Account created successfully')
  }

  @Post('login')
  @Public()
  @Throttle({ long: { limit: 25, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, req.headers['user-agent'], req.ip)
    this.setAuthCookies(req, res, result.tokens)
    return successResponse(result, 'Login successful')
  }

  @Post('refresh')
  @Public()
  @UseGuards(JwtRefreshGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(
    @CurrentUser() user: JwtPayload & { refreshToken: string },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.refresh(user.sub, user.refreshToken)
    this.setAuthCookies(req, res, result.tokens)
    return successResponse(result, 'Token refreshed')
  }

  @Post('logout')
  @NoWorkspaceRequired()
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout current session' })
  async logout(
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = extractCookie(req, REFRESH_COOKIE) ?? undefined
    await this.authService.logout(userId, refreshToken)
    res.clearCookie(ACCESS_COOKIE, { path: '/' })
    res.clearCookie(REFRESH_COOKIE, { path: '/' })
    return successResponse(null, 'Logged out successfully')
  }

  @Get('me')
  @NoWorkspaceRequired()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  async me(@CurrentUser('sub') userId: string) {
    const user = await this.authService.getProfile(userId)
    return successResponse(user)
  }

  @Patch('profile')
  @NoWorkspaceRequired()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile' })
  async updateProfile(
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    const user = await this.authService.updateProfile(userId, dto)
    return successResponse(user, 'Profile updated')
  }

  @Post('forgot-password')
  @Public()
  @Throttle({ long: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(dto.email)
    return successResponse(result)
  }

  @Post('reset-password')
  @Public()
  @Throttle({ long: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(
      dto.email,
      dto.token,
      dto.newPassword,
    )
    return successResponse(result)
  }
}
