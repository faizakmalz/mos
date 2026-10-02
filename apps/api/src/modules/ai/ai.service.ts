import { Injectable, ServiceUnavailableException, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { AiConversationEntity } from './entities/ai-conversation.entity'
import { AiMessageEntity } from './entities/ai-message.entity'
import type { SendMessageDto } from './dto/send-message.dto'
import { AiContextService } from './ai-context.service'

const DEFAULT_MODEL = 'gpt-4o-mini'

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name)

  constructor(
    @InjectRepository(AiConversationEntity)
    private readonly conversationRepo: Repository<AiConversationEntity>,
    @InjectRepository(AiMessageEntity)
    private readonly messageRepo: Repository<AiMessageEntity>,
    private readonly contextService: AiContextService,
  ) {}

  /** Model actually used for completions; overridable with OPENAI_MODEL. */
  private get model(): string {
    return process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL
  }

  /**
   * Throws when the module is not configured.
   *
   * This used to return the string 'AI not configured — set OPENAI_API_KEY' as
   * if it were an assistant reply: the message was persisted and the caller got
   * a 200 with plausible-looking content, so a missing key was indistinguishable
   * from a working model. Callers must know.
   */
  private assertConfigured(): void {
    if (!process.env.OPENAI_API_KEY?.trim()) {
      throw new ServiceUnavailableException(
        'AI is not configured on this server: OPENAI_API_KEY is not set',
      )
    }
  }

  // ─── Chat ──────────────────────────────────────────────────────────────────

  async chat(workspaceId: string, memberId: string, dto: SendMessageDto) {
    // Fail before writing anything, so a misconfigured instance does not persist
    // half-finished conversations.
    this.assertConfigured()

    // Get or create conversation
    let conversation: AiConversationEntity
    if (dto.conversationId) {
      const found = await this.conversationRepo.findOne({
        where: { id: dto.conversationId, workspaceId },
      })
      conversation = found ?? await this.createConversation(workspaceId, memberId)
    } else {
      conversation = await this.createConversation(workspaceId, memberId)
    }

    // Save user message
    const userMessage = this.messageRepo.create({
      workspaceId,
      conversationId: conversation.id,
      role: 'user',
      content: dto.content,
    })
    await this.messageRepo.save(userMessage)

    // Get AI response
    const aiResponse = await this.callAI(workspaceId, dto.content, conversation.id)

    // Save assistant message
    const assistantMessage = this.messageRepo.create({
      workspaceId,
      conversationId: conversation.id,
      role: 'assistant',
      content: aiResponse.content,
      tokensUsed: aiResponse.tokensUsed ?? null,
    })
    await this.messageRepo.save(assistantMessage)

    return { conversation, userMessage, assistantMessage }
  }

  async listConversations(workspaceId: string, memberId: string) {
    return this.conversationRepo.find({
      where: { workspaceId, memberId },
      order: { createdAt: 'DESC' },
    })
  }

  async getConversationMessages(conversationId: string, workspaceId: string, memberId: string) {
    const conversation = await this.conversationRepo.findOne({
      where: { id: conversationId, workspaceId, memberId },
    })
    if (!conversation) return null
    return this.messageRepo.find({
      where: { conversationId, workspaceId },
      order: { createdAt: 'ASC' },
    })
  }

  // ─── Insights ──────────────────────────────────────────────────────────────

  async generateWorkspaceSummary(workspaceId: string): Promise<{ summary: string }> {
    this.assertConfigured()
    const context = await this.contextService.buildWorkspaceContext(workspaceId)
    const prompt = `Based on the following workspace data, provide a concise weekly summary with key highlights, risks, and recommendations:\n\n${context}`
    const response = await this.callAI(workspaceId, prompt)
    return { summary: response.content }
  }

  async generateProjectInsight(projectId: string, workspaceId: string): Promise<{ insight: string }> {
    this.assertConfigured()
    const context = await this.contextService.buildProjectContext(projectId, workspaceId)
    const prompt = `Analyze the following project data and provide a health analysis with risks, progress assessment, and actionable recommendations:\n\n${context}`
    const response = await this.callAI(workspaceId, prompt)
    return { insight: response.content }
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private async createConversation(workspaceId: string, memberId: string): Promise<AiConversationEntity> {
    const conv = this.conversationRepo.create({ workspaceId, memberId })
    return this.conversationRepo.save(conv)
  }

  private async callAI(
    workspaceId: string,
    prompt: string,
    conversationId?: string,
  ): Promise<{ content: string; tokensUsed?: number }> {
    const apiKey = process.env.OPENAI_API_KEY?.trim()
    if (!apiKey) {
      // assertConfigured() runs first in every caller; kept as a hard stop.
      throw new ServiceUnavailableException(
        'AI is not configured on this server: OPENAI_API_KEY is not set',
      )
    }

    // Build message history for context if conversationId provided
    let messages: { role: string; content: string }[] = []
    if (conversationId) {
      const history = await this.messageRepo.find({
        where: { conversationId, workspaceId },
        order: { createdAt: 'ASC' },
        take: 20,
      })
      messages = history.map((m) => ({ role: m.role, content: m.content }))
    }
    messages.push({ role: 'user', content: prompt })

    const model = this.model
    let response: Response
    try {
      response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 1000,
        }),
      })
    } catch (err) {
      this.logger.error(`OpenAI request failed for model=${model}: ${String(err)}`)
      throw new ServiceUnavailableException('Could not reach the AI provider')
    }

    if (!response.ok) {
      // Surfaced as a 5xx rather than substituted into the transcript, so a
      // provider outage is never persisted as though the model had said it.
      const body = await response.text().catch(() => '')
      this.logger.error(
        `OpenAI returned ${response.status} for model=${model}: ${body.slice(0, 500)}`,
      )
      throw new ServiceUnavailableException(
        `AI provider returned ${response.status}. Check the server logs and your OPENAI_API_KEY / OPENAI_MODEL settings.`,
      )
    }

    const data = (await response.json()) as {
      choices: { message: { content: string } }[]
      usage?: { total_tokens: number }
    }
    const content = data.choices?.[0]?.message?.content
    if (!content) {
      throw new ServiceUnavailableException('AI provider returned an empty response')
    }
    return { content, tokensUsed: data.usage?.total_tokens }
  }
}
