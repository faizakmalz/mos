import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddRelatedDocIds1798372039464 implements MigrationInterface {
  name = 'AddRelatedDocIds1798372039464'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" ADD "related_doc_ids" jsonb NOT NULL DEFAULT '[]'`)
    await queryRunner.query(`ALTER TABLE "projects" ADD "related_doc_ids" jsonb NOT NULL DEFAULT '[]'`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "related_doc_ids"`)
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "related_doc_ids"`)
  }
}
