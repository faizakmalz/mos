import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'
import { Request, Response } from 'express'
import type { ApiErrorResponse, ValidationError } from '../responses/api-response.interface'

/**
 * Global HTTP exception filter.
 * Transforms all exceptions into the standard ApiErrorResponse shape.
 *
 * Per docs: All errors must be Logged + Typed + User Friendly.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()

    const { status, body } = this.resolveException(exception)

    // Log server errors (5xx) with full stack, client errors (4xx) briefly
    if (status >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} → ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      )
    } else {
      this.logger.warn(`[${request.method}] ${request.url} → ${status}: ${body.message}`)
    }

    response.status(status).json(body)
  }

  private resolveException(exception: unknown): {
    status: number
    body: ApiErrorResponse
  } {
    // NestJS HttpException (includes class-validator BadRequestException)
    if (exception instanceof HttpException) {
      const status = exception.getStatus()
      const exceptionResponse = exception.getResponse()

      // class-validator produces an array of messages
      if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'message' in exceptionResponse
      ) {
        const raw = exceptionResponse as {
          message: string | string[]
          error?: string
          statusCode?: number
        }

        const errors: ValidationError[] = Array.isArray(raw.message)
          ? raw.message.map((msg) => this.parseValidationMessage(msg))
          : []

        const message = Array.isArray(raw.message)
          ? 'Validation failed'
          : raw.message

        return {
          status,
          body: {
            success: false,
            message,
            code: this.statusToCode(status),
            ...(errors.length > 0 && { errors }),
          },
        }
      }

      return {
        status,
        body: {
          success: false,
          message: typeof exceptionResponse === 'string'
            ? exceptionResponse
            : exception.message,
          code: this.statusToCode(status),
        },
      }
    }

    // Unknown / unhandled errors
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        success: false,
        message: 'An unexpected error occurred',
        code: 'INTERNAL_SERVER_ERROR',
      },
    }
  }

  private parseValidationMessage(msg: string): ValidationError {
    // class-validator messages format: "field must be ..."
    const parts = msg.split(' ')
    const field = parts[0] ?? 'unknown'
    return { field, message: msg }
  }

  private statusToCode(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_SERVER_ERROR',
      503: 'SERVICE_UNAVAILABLE',
    }
    return map[status] ?? `HTTP_${status}`
  }
}
