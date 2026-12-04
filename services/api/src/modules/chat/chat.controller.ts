import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  idParamSchema,
  listConversationsQuerySchema,
  listMessagesQuerySchema,
  sendMessageSchema,
  startConversationSchema,
  tradeQuerySchema,
  type ListConversationsQuery,
  type ListMessagesQuery,
  type SendMessageInput,
  type StartConversationInput,
  type TradeQuery,
} from '@makhzan/validators';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { RequireRoles } from '../auth/decorators/authorization.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { ChatService } from './chat.service.js';

const idParam = () => new ZodValidationPipe(idParamSchema);

@ApiTags('chat')
@ApiBearerAuth('access-token')
@RequireRoles('BUYER', 'SUPPLIER')
@Controller('conversations')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get()
  @ApiOperation({ summary: 'My conversations, most recent first' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listConversationsQuerySchema)) query: ListConversationsQuery,
  ) {
    return this.chat.list(user, query);
  }

  @Post()
  @ApiOperation({ summary: 'Open (or find) the conversation with a counterpart business' })
  start(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(startConversationSchema)) body: StartConversationInput,
  ) {
    return this.chat.start(user, body);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Messages, newest first' })
  messages(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Query(new ZodValidationPipe(listMessagesQuerySchema)) query: ListMessagesQuery,
  ) {
    return this.chat.messages(user, params.id, query);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Send a message' })
  send(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Body(new ZodValidationPipe(sendMessageSchema)) body: SendMessageInput,
  ) {
    return this.chat.send(user, params.id, body);
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Mark the other side’s messages as read' })
  read(
    @CurrentUser() user: AuthenticatedUser,
    @Param(idParam()) params: { id: string },
    @Query(new ZodValidationPipe(tradeQuerySchema)) query: TradeQuery,
  ) {
    return this.chat.markRead(user, params.id, query);
  }
}
