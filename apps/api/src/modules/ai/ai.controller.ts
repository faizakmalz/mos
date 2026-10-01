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
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { successResponse } from '../../common/responses/response.helper'

@ApiTags('AI')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @ApiOperation({ summary: 'Send message to AI assistant' })
  async chat(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') memberId: string,
    @Body() dto: SendMessageDto,
  ) {
    const result = await this.aiService.chat(workspaceId, memberId, dto)
    return successResponse(result)
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List my AI conversations' })
  async listConversations(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') memberId: string,
  ) {
    const conversations = await this.aiService.listConversations(workspaceId, memberId)
    return successResponse(conversations)
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get messages for an AI conversation' })
  async getConversationMessages(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') memberId: string,
  ) {
    const messages = await this.aiService.getConversationMessages(id, workspaceId, memberId)
    return successResponse(messages)
  }

  @Get('workspace/summary')
  @ApiOperation({ summary: 'Generate workspace AI summary' })
  async getWorkspaceSummary(@WorkspaceId() workspaceId: string) {
    const result = await this.aiService.generateWorkspaceSummary(workspaceId)
    return successResponse(result)
  }

  @Get('project/:id/insight')
  @ApiOperation({ summary: 'Generate AI project insight' })
  async getProjectInsight(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
  ) {
    const result = await this.aiService.generateProjectInsight(id, workspaceId)
    return successResponse(result)
  }
}
