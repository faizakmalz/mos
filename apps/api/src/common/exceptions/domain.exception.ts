import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common'

/**
 * Domain exceptions with typed error codes.
 * Services throw these — the HttpExceptionFilter serializes them.
 *
 * Per docs: All errors must be Logged + Typed + User Friendly.
 * Per docs: Business logic only in Service layer.
 */

export class DomainNotFoundException extends NotFoundException {
  constructor(entity: string, id?: string) {
    super(id ? `${entity} with id '${id}' not found` : `${entity} not found`)
  }
}

export class DomainConflictException extends ConflictException {
  constructor(message: string) {
    super(message)
  }
}

export class DomainValidationException extends BadRequestException {
  constructor(message: string) {
    super(message)
  }
}

export class DomainForbiddenException extends ForbiddenException {
  constructor(message = 'You do not have permission to perform this action') {
    super(message)
  }
}

export class DomainUnauthorizedException extends UnauthorizedException {
  constructor(message = 'Authentication required') {
    super(message)
  }
}

export class WorkspaceAccessException extends ForbiddenException {
  constructor() {
    super('Access to this workspace is not allowed')
  }
}
