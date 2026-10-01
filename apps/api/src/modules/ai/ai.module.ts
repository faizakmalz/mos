import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AiController } from './ai.controller'
import { AiService } from './ai.service'
import { AiContextService } from './ai-context.service'
import { AiConversationEntity } from './entities/ai-conversation.entity'
import { AiMessageEntity } from './entities/ai-message.entity'

@Module({
  imports: [
    TypeOrmModule.forFeature([AiConversationEntity, AiMessageEntity]),
  ],
  controllers: [AiController],
  providers: [AiService, AiContextService],
  exports: [AiService],
})
export class AiModule {}
