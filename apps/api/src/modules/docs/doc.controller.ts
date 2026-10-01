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
  UploadedFile,
  UseInterceptors,
  Res,
  BadRequestException,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import type { Response } from 'express'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery, ApiConsumes } from '@nestjs/swagger'
import { DocService } from './doc.service'
import { CreateDocDto } from './dto/create-doc.dto'
import { UpdateDocDto } from './dto/update-doc.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'

const DOC_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]

function docFileInterceptor() {
  return FileInterceptor('file', {
    limits: { fileSize: 25 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const name = (file.originalname ?? '').toLowerCase()
      const okExt = name.endsWith('.docx') || name.endsWith('.xlsx')
      const okMime = !file.mimetype || DOC_MIME_TYPES.includes(file.mimetype)
      if (okExt && okMime) return cb(null, true)
      cb(new BadRequestException('Only .docx and .xlsx files are allowed') as any, false)
    },
  })
}

@ApiTags('Docs')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('docs')
export class DocController {
  constructor(private readonly docService: DocService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.docs.create)
  @ApiOperation({ summary: 'Create a blank document (workspace or project)' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDocDto,
  ) {
    const doc = await this.docService.createBlank(workspaceId, userId, dto)
    return successResponse(doc, 'Document created')
  }

  @Post('personal')
  @RequirePermissions(PERMISSIONS.docs.create)
  @ApiOperation({ summary: 'Create a blank personal document' })
  async createPersonal(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDocDto,
  ) {
    const doc = await this.docService.createBlank(workspaceId, userId, dto, 'personal')
    return successResponse(doc, 'Personal document created')
  }

  @Post('upload')
  @RequirePermissions(PERMISSIONS.docs.create)
  @UseInterceptors(docFileInterceptor())
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a .docx or .xlsx file' })
  async upload(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDocDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    const doc = await this.docService.upload(workspaceId, userId, dto, file)
    return successResponse(doc, 'Document uploaded')
  }

  @Post('upload/personal')
  @RequirePermissions(PERMISSIONS.docs.create)
  @UseInterceptors(docFileInterceptor())
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a personal .docx or .xlsx file' })
  async uploadPersonal(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDocDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    const doc = await this.docService.upload(workspaceId, userId, dto, file, 'personal')
    return successResponse(doc, 'Personal document uploaded')
  }

  @Get()
  @RequirePermissions(PERMISSIONS.docs.read)
  @ApiOperation({ summary: 'List documents' })
  @ApiQuery({ name: 'scope', required: false, enum: ['workspace', 'project', 'personal'] })
  @ApiQuery({ name: 'projectId', required: false })
  @ApiQuery({ name: 'archived', required: false })
  @ApiQuery({ name: 'pinned', required: false })
  @ApiQuery({ name: 'type', required: false, enum: ['docx', 'xlsx'] })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Query('scope') scope?: string,
    @Query('projectId') projectId?: string,
    @Query('archived') archived?: string,
    @Query('pinned') pinned?: string,
    @Query('type') type?: string,
  ) {
    const docs = await this.docService.findAll(workspaceId, userId, {
      scope: scope as any,
      projectId,
      archived: archived === undefined ? undefined : archived === 'true',
      pinned: pinned === undefined ? undefined : pinned === 'true',
      type: type as any,
    })
    return successResponse(docs)
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.docs.read)
  @ApiOperation({ summary: 'Get a document' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    const doc = await this.docService.findOne(id, workspaceId, userId)
    return successResponse(doc)
  }

  @Get(':id/download')
  @RequirePermissions(PERMISSIONS.docs.read)
  @ApiOperation({ summary: 'Download the document binary' })
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Res() res: Response,
  ) {
    const { buffer, fileName, mimeType } = await this.docService.download(id, workspaceId, userId)
    res.setHeader('Content-Type', mimeType)
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)
    res.setHeader('Content-Length', String(buffer.length))
    res.end(buffer)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.docs.update)
  @ApiOperation({ summary: 'Update a document (metadata or content)' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateDocDto,
  ) {
    const doc = await this.docService.update(id, workspaceId, userId, dto)
    return successResponse(doc, 'Document updated')
  }

  @Patch(':id/pin')
  @RequirePermissions(PERMISSIONS.docs.update)
  @ApiOperation({ summary: 'Toggle a document pinned state' })
  async togglePin(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body('pinned') pinned: boolean,
  ) {
    const doc = await this.docService.togglePin(id, workspaceId, userId, !!pinned)
    return successResponse(doc, pinned ? 'Document pinned' : 'Document unpinned')
  }

  @Patch(':id/archive')
  @RequirePermissions(PERMISSIONS.docs.update)
  @ApiOperation({ summary: 'Toggle a document archived state' })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body('archived') archived: boolean,
  ) {
    const doc = await this.docService.archive(id, workspaceId, userId, !!archived)
    return successResponse(doc, archived ? 'Document archived' : 'Document restored')
  }

  @Post(':id/file')
  @RequirePermissions(PERMISSIONS.docs.update)
  @UseInterceptors(docFileInterceptor())
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Save the edited document binary back (e.g. xlsx)' })
  async saveFile(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    const doc = await this.docService.saveFile(id, workspaceId, userId, file)
    return successResponse(doc, 'Document saved')
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.docs.delete)
  @ApiOperation({ summary: 'Delete a document' })
  async delete(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
  ) {
    await this.docService.delete(id, workspaceId, userId)
    return successResponse(null, 'Document deleted')
  }
}