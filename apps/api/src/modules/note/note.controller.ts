import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  Res,
  Req,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery, ApiBody } from '@nestjs/swagger'
import { NoteService } from './note.service'
import { CreateNoteDto } from './dto/create-note.dto'
import { UpdateNoteDto } from './dto/update-note.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'
import {
  resolvePagination,
  setPaginationHeaders,
} from '../../common/pagination/list-pagination'
import { TogglePinDto } from '../../common/dto/toggle-pin.dto'
import { ToggleArchiveDto } from '../../common/dto/toggle-archive.dto'
import {
  assertBooleanFields,
  requireBooleanBody,
} from '../../common/dto/require-boolean-body'

@ApiTags('Notes')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('notes')
export class NoteController {
  constructor(private readonly noteService: NoteService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.note.create)
  @ApiOperation({ summary: 'Create a shared note (workspace or project)' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateNoteDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isPinned'])
    const note = await this.noteService.create(workspaceId, userId, dto)
    return successResponse(note, 'Note created')
  }

  @Post('personal')
  @RequirePermissions(PERMISSIONS.note.create)
  @ApiOperation({ summary: 'Create a personal note (todo list) for the current user' })
  async createPersonal(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateNoteDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isPinned'])
    const note = await this.noteService.createPersonal(workspaceId, userId, dto)
    return successResponse(note, 'Personal note created')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.note.read)
  @ApiOperation({ summary: 'List notes' })
  @ApiQuery({ name: 'scope', required: false, enum: ['workspace', 'project', 'personal'] })
  @ApiQuery({ name: 'projectId', required: false })
  @ApiQuery({ name: 'archived', required: false })
  @ApiQuery({ name: 'pinned', required: false })
  @ApiQuery({ name: 'limit', required: false, description: 'Max rows (default 100, max 200)' })
  @ApiQuery({ name: 'offset', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Query('scope') scope?: string,
    @Query('projectId') projectId?: string,
    @Query('archived') archived?: string,
    @Query('pinned') pinned?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const pagination = resolvePagination(limit, offset)
    const { items, total } = await this.noteService.findAll(
      workspaceId,
      userId,
      {
        scope: scope as any,
        projectId,
        archived: archived === undefined ? undefined : archived === 'true',
        pinned: pinned === undefined ? undefined : pinned === 'true',
      },
      pagination,
    )
    if (res) setPaginationHeaders(res, pagination, total)
    return successResponse(items)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.note.read)
  @ApiOperation({ summary: 'Get a note' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const note = await this.noteService.findOne(id, workspaceId, userId)
    return successResponse(note)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.note.update)
  @ApiOperation({ summary: 'Update a note' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateNoteDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isPinned', 'isArchived'])
    const note = await this.noteService.update(id, workspaceId, userId, dto)
    return successResponse(note, 'Note updated')
  }

  @Patch(':id/pin')
  @RequirePermissions(PERMISSIONS.note.update)
  @ApiBody({ type: TogglePinDto })
  @ApiOperation({ summary: 'Set a note pinned state' })
  async togglePin(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
  ) {
    const pinned = requireBooleanBody(req.body, 'pinned')
    const note = await this.noteService.togglePin(id, workspaceId, userId, pinned)
    return successResponse(note, pinned ? 'Note pinned' : 'Note unpinned')
  }

  @Patch(':id/archive')
  @RequirePermissions(PERMISSIONS.note.update)
  @ApiBody({ type: ToggleArchiveDto })
  @ApiOperation({ summary: 'Set a note archived state' })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
  ) {
    const archived = requireBooleanBody(req.body, 'archived')
    const note = await this.noteService.archive(id, workspaceId, userId, archived)
    return successResponse(note, archived ? 'Note archived' : 'Note restored')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.note.delete)
  @ApiOperation({ summary: 'Delete a note' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.noteService.delete(id, workspaceId, userId)
    return successResponse(null, 'Note deleted')
  }
}