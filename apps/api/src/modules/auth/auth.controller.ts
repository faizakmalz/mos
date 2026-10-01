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
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger'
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
import { UseGuards } from '@nestjs/common'
import { successResponse } from '../../common/responses/response.helper'
import type { JwtPayload } from '../../common/auth/interfaces/jwt-payload.interface'

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @Public()
  @ApiOperation({ summary: 'Register a new account' })
  async register(@Body() dto: RegisterDto) {
    const result = await this.authService.register(dto)
    return successResponse(result, 'Account created successfully')
  }

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(
      dto,
      req.headers['user-agent'],
      req.ip,
    )

    res.cookie('mos_access_token', result.tokens.accessToken, {
      httpOnly: false, // Diset false dulu/atau true jika mau secure, yang penting sameSite:'lax'
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000, // Misal 15 menit sesuai expiry JWT
    })

    return successResponse(result, 'Login successful')
  }

  @Post('refresh')
  @Public()
  @UseGuards(JwtRefreshGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(
    @CurrentUser() user: JwtPayload & { refreshToken: string },@Res({ passthrough: true }) res: Response
  ) {
    const result = await this.authService.refresh(user.sub, user.refreshToken)
    res.cookie('mos_access_token', result.tokens.accessToken, {
      httpOnly: false,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000,
    })
    return successResponse(result, 'Token refreshed')
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Logout current session' })
  async logout(@CurrentUser('sub') userId: string, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(userId)
    res.clearCookie('mos_access_token', { path: '/' })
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
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.forgotPassword(dto.email)
    return successResponse(result)
  }

  @Post('reset-password')
  @Public()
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
