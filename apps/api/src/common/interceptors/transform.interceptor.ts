import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common'
import { Observable } from 'rxjs'
import { map } from 'rxjs/operators'
import type { ApiSuccessResponse } from '../responses/api-response.interface'

/**
 * Wraps all controller return values into the standard ApiSuccessResponse shape.
 * Controllers that already return a full ApiSuccessResponse are passed through unchanged.
 *
 * This ensures consistent response structure across all endpoints.
 */
@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ApiSuccessResponse<T>>
{
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T>> {
    return next.handle().pipe(
      map((data) => {
        // If the response is already in ApiResponse format, pass through
        if (
          data !== null &&
          typeof data === 'object' &&
          'success' in (data as object)
        ) {
          return data as unknown as ApiSuccessResponse<T>
        }

        // Wrap plain return values
        return {
          success: true,
          data,
        } as ApiSuccessResponse<T>
      }),
    )
  }
}
