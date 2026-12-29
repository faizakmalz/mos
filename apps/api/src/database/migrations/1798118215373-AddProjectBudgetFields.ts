import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddProjectBudgetFields1798118215373 implements MigrationInterface {
  name = 'AddProjectBudgetFields1798118215373'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "projects" ADD "budget_amount" bigint`)
    await queryRunner.query(`ALTER TABLE "projects" ADD "billed_amount" bigint`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "billed_amount"`)
    await queryRunner.query(`ALTER TABLE "projects" DROP COLUMN "budget_amount"`)
  }
}
