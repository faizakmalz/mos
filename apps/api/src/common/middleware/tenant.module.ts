import { Module, Global, MiddlewareConsumer, NestModule, RequestMethod } from '@nestjs/common'
import { TenantMiddleware } from './tenant.middleware'
import { TenantContext } from './tenant-context.service'

/**
 * Global tenant module.
 * Registers TenantMiddleware on all routes and exports TenantContext
 * so any module can inject it without re-importing.
 */
@Global()
@Module({
  providers: [TenantContext],
  exports: [TenantContext],
})
export class TenantModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(TenantMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL })
  }
}
