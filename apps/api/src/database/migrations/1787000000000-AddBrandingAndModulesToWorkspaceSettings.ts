import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddBrandingAndModulesToWorkspaceSettings1787000000000
  implements MigrationInterface
{
  name = 'AddBrandingAndModulesToWorkspaceSettings1787000000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "workspace_settings"
      ADD COLUMN "brand_color" VARCHAR,
      ADD COLUMN "enabled_modules" JSONB DEFAULT '[]'
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "workspace_settings"
      DROP COLUMN IF EXISTS "brand_color",
      DROP COLUMN IF EXISTS "enabled_modules"
    `)
  }
}