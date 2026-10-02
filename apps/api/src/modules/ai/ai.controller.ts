import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  ParseUUIDPipe,
} from '@nestjs/common'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger'
import { AiService } from './ai.service'
import { SendMessageDto } from './dto/send-message.dto'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { MemberContext } from '../../common/auth/decorators/member-context.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

/**
 * AI routes.
 *
 * Every route is permission-gated; previously any member could burn OpenAI quota
 * through a guessed X-Workspace-ID.
 *
 * Conversations are keyed by the real member id (not the JWT `sub`, which is a
 * userId). MemberContextGuard now rejects non-members, so the member id it
 * resolves is guaranteed to exist.
 */
@ApiTags('AI')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @RequirePermissions(PERMISSIONS.ai.chat)
  @ApiOperation({ summary: 'Send message to AI assistant' })
  async chat(
    @WorkspaceId() workspaceId: string,
    @MemberContext('memberId') memberId: string,
    @Body() dto: SendMessageDto,
  ) {
    const result = await this.aiService.chat(workspaceId, memberId, dto)
    return successResponse(result)
  }

  @Get('conversations')
  @RequirePermissions(PERMISSIONS.ai.read)
  @ApiOperation({ summary: 'List my AI conversations' })
  async listConversations(
    @WorkspaceId() workspaceId: string,
    @MemberContext('memberId') memberId: string,
  ) {
    const conversations = await this.aiService.listConversations(workspaceId, memberId)
    return successResponse(conversations)
  }

  @Get('conversations/:id/messages')
  @RequirePermissions(PERMISSIONS.ai.read)
  @ApiOperation({ summary: 'Get messages for an AI conversation' })
  async getConversationMessages(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @MemberContext('memberId') memberId: string,
  ) {
    const messages = await this.aiService.getConversationMessages(id, workspaceId, memberId)
    return successResponse(messages)
  }

  @Get('workspace/summary')
  @RequirePermissions(PERMISSIONS.ai.summary)
  @ApiOperation({ summary: 'Generate workspace AI summary' })
  async getWorkspaceSummary(@WorkspaceId() workspaceId: string) {
    const result = await this.aiService.generateWorkspaceSummary(workspaceId)
    return successResponse(result)
  }

  @Get('project/:id/insight')
  @RequirePermissions(PERMISSIONS.ai.insight)
  @ApiOperation({ summary: 'Generate AI project insight' })
  async getProjectInsight(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const result = await this.aiService.generateProjectInsight(id, workspaceId)
    return successResponse(result)
  }
}
