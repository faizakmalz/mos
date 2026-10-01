import {
  Repository,
  FindOptionsWhere,
  FindManyOptions,
  DeepPartial,
  EntityManager,
} from 'typeorm'
import { WorkspaceScopedEntity } from '../entities/base.entity'

export interface PaginationOptions {
  page?: number
  limit?: number
}

export interface PaginatedResult<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

/**
 * Base repository for workspace-scoped entities.
 * Provides findById, findMany, create, update, softDelete
 * with workspace isolation enforced on all queries.
 *
 * Per docs: Repository only responsible for data access.
 * Never put business logic, permission, or validation here.
 */
export abstract class BaseWorkspaceRepository<T extends WorkspaceScopedEntity> {
  constructor(protected readonly repo: Repository<T>) {}

  async findById(id: string, workspaceId: string): Promise<T | null> {
    return this.repo.findOne({
      where: { id, workspaceId } as FindOptionsWhere<T>,
    })
  }

  async findMany(
    workspaceId: string,
    options?: FindManyOptions<T>,
  ): Promise<T[]> {
    return this.repo.find({
      ...options,
      where: {
        ...(options?.where as object),
        workspaceId,
      } as FindOptionsWhere<T>,
    })
  }

  async findPaginated(
    workspaceId: string,
    pagination: PaginationOptions,
    options?: FindManyOptions<T>,
  ): Promise<PaginatedResult<T>> {
    const page = pagination.page ?? 1
    const limit = Math.min(pagination.limit ?? 20, 100)
    const skip = (page - 1) * limit

    const [data, total] = await this.repo.findAndCount({
      ...options,
      where: {
        ...(options?.where as object),
        workspaceId,
      } as FindOptionsWhere<T>,
      skip,
      take: limit,
    })

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    }
  }

  async create(data: DeepPartial<T>): Promise<T> {
    const entity = this.repo.create(data)
    return this.repo.save(entity)
  }

  async update(id: string, workspaceId: string, data: DeepPartial<T>): Promise<T | null> {
    const entity = await this.findById(id, workspaceId)
    if (!entity) return null
    Object.assign(entity, data)
    return this.repo.save(entity)
  }

  async softDelete(id: string, workspaceId: string): Promise<boolean> {
    const entity = await this.findById(id, workspaceId)
    if (!entity) return false
    await this.repo.softRemove(entity)
    return true
  }

  async withTransaction<R>(fn: (manager: EntityManager) => Promise<R>): Promise<R> {
    return this.repo.manager.transaction(fn)
  }

  async count(workspaceId: string, where?: FindOptionsWhere<T>): Promise<number> {
    return this.repo.count({
      where: { ...where, workspaceId } as FindOptionsWhere<T>,
    })
  }
}
