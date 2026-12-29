import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddWorkflowStateStatusCategory1798383182709 implements MigrationInterface {
  name = 'AddWorkflowStateStatusCategory1798383182709'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "workflow_states" ADD "status_category" character varying(24)`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "workflow_states" DROP COLUMN "status_category"`)
  }
}
