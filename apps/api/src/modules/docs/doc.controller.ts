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
  Req,
  BadRequestException,
  Logger,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader, ApiQuery, ApiConsumes, ApiBody } from '@nestjs/swagger'
import { DocService } from './doc.service'
import { CreateDocDto } from './dto/create-doc.dto'
import { UpdateDocDto } from './dto/update-doc.dto'
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator'
import { WorkspaceId } from '../../common/auth/decorators/workspace.decorator'
import { RequirePermissions } from '../../common/auth/decorators/permissions.decorator'
import { PERMISSIONS } from '../../common/auth/permissions.constants'
import { successResponse } from '../../common/responses/response.helper'
import { contentDisposition } from '../../common/responses/content-disposition'
import {
  resolvePagination,
  setPaginationHeaders,
} from '../../common/pagination/list-pagination'
import { limitedFileInterceptor, type UploadFileFilter } from '../../common/upload/upload-limits'
import { TogglePinDto } from '../../common/dto/toggle-pin.dto'
import { ToggleArchiveDto } from '../../common/dto/toggle-archive.dto'
import {
  assertBooleanFields,
  requireBooleanBody,
} from '../../common/dto/require-boolean-body'

const DOC_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]

// Size limits come from UPLOAD_LIMITS via limitedFileInterceptor; only the
// content restriction is specific to documents.
function docFileInterceptor() {
  const fileFilter: UploadFileFilter = (_req, file, cb) => {
    const name = (file.originalname ?? '').toLowerCase()
    const okExt = name.endsWith('.docx') || name.endsWith('.xlsx')
    const okMime = !file.mimetype || DOC_MIME_TYPES.includes(file.mimetype)
    if (okExt && okMime) return cb(null, true)
    cb(new BadRequestException('Only .docx and .xlsx files are allowed') as any, false)
  }
  return limitedFileInterceptor('file', fileFilter)
}

@ApiTags('Docs')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Workspace-ID', required: true })
@Controller('docs')
export class DocController {
  private readonly logger = new Logger(DocController.name)

  constructor(private readonly docService: DocService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.docs.create)
  @ApiOperation({ summary: 'Create a blank document (workspace or project)' })
  async create(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: CreateDocDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isPinned'])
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
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isPinned'])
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
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    assertBooleanFields(req.body, ['isPinned'])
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
    @Req() req: Request,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('A .docx or .xlsx file is required')
    }
    assertBooleanFields(req.body, ['isPinned'])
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
  @ApiQuery({ name: 'limit', required: false, description: 'Max rows (default 100, max 200)' })
  @ApiQuery({ name: 'offset', required: false })
  async findAll(
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Query('scope') scope?: string,
    @Query('projectId') projectId?: string,
    @Query('archived') archived?: string,
    @Query('pinned') pinned?: string,
    @Query('type') type?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const pagination = resolvePagination(limit, offset)
    const { items, total } = await this.docService.findAll(
      workspaceId,
      userId,
      {
        scope: scope as any,
        projectId,
        archived: archived === undefined ? undefined : archived === 'true',
        pinned: pinned === undefined ? undefined : pinned === 'true',
        type: type as any,
      },
      pagination,
    )
    if (res) setPaginationHeaders(res, pagination, total)
    return successResponse(items)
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
    const { stream, size, fileName, mimeType } = await this.docService.download(
      id,
      workspaceId,
      userId,
    )
    res.setHeader('Content-Type', mimeType)
    // Sanitized: fileName is user-supplied and was interpolated raw, allowing
    // CRLF header injection.
    res.setHeader('Content-Disposition', contentDisposition(fileName))
    if (size !== undefined) res.setHeader('Content-Length', String(size))

    stream.on('error', (err) => {
      // Headers are already sent, so the only honest signal left is to cut the
      // response rather than leave the client waiting on a truncated body.
      if (!res.headersSent) {
        res.status(500)
      }
      res.end()
      this.logger.error(`Download stream failed for doc ${id}: ${String(err)}`)
    })
    stream.pipe(res)
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.docs.update)
  @ApiOperation({ summary: 'Update a document (metadata or content)' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: UpdateDocDto,
    @Req() req: Request,
  ) {
    assertBooleanFields(req.body, ['isPinned', 'isArchived'])
    const doc = await this.docService.update(id, workspaceId, userId, dto)
    return successResponse(doc, 'Document updated')
  }

  @Patch(':id/pin')
  @RequirePermissions(PERMISSIONS.docs.update)
  @ApiBody({ type: TogglePinDto })
  @ApiOperation({ summary: 'Set a document pinned state' })
  async togglePin(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
  ) {
    const pinned = requireBooleanBody(req.body, 'pinned')
    const doc = await this.docService.togglePin(id, workspaceId, userId, pinned)
    return successResponse(doc, pinned ? 'Document pinned' : 'Document unpinned')
  }

  @Patch(':id/archive')
  @RequirePermissions(PERMISSIONS.docs.update)
  @ApiBody({ type: ToggleArchiveDto })
  @ApiOperation({ summary: 'Set a document archived state' })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @WorkspaceId() workspaceId: string,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
  ) {
    const archived = requireBooleanBody(req.body, 'archived')
    const doc = await this.docService.archive(id, workspaceId, userId, archived)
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