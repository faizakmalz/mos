import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddDeletedAtToWorkspaceSettings1786868000000 implements MigrationInterface {
  name = 'AddDeletedAtToWorkspaceSettings1786868000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "workspace_settings"
      ADD COLUMN "deleted_at" TIMESTAMPTZ
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "workspace_settings"
      DROP COLUMN "deleted_at"
    `)
  }
}
