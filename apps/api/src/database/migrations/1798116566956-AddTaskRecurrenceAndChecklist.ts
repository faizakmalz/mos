import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddTaskRecurrenceAndChecklist1798116566956 implements MigrationInterface {
  name = 'AddTaskRecurrenceAndChecklist1798116566956'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" ADD "recurrence_rule" character varying`)
    await queryRunner.query(`ALTER TABLE "tasks" ADD "checklist" jsonb`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "checklist"`)
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "recurrence_rule"`)
  }
}
