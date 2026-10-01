# Migrations

Migrations are managed via TypeORM CLI.

## Commands

```bash
# Run all pending migrations
npm run db:migrate

# Revert last migration
npm run db:migrate:revert

# Generate a new migration from entity changes
npm run db:migrate:generate -- src/database/migrations/MigrationName
```

## Convention

File format: `{timestamp}-{PascalCaseName}.ts`

Example: `1700000000000-CreateUsersTable.ts`

## Order

Migrations must be applied in order:

1. Core tables (users, workspaces)
2. Identity tables
3. Domain tables per phase
