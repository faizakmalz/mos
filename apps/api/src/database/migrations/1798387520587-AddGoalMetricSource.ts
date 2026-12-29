import { MigrationInterface, QueryRunner } from "typeorm";

export class AddGoalMetricSource1798387520587 implements MigrationInterface {
    name = 'AddGoalMetricSource1798387520587'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "goals" ADD "metric_source" character varying(32) NOT NULL DEFAULT 'manual'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "goals" DROP COLUMN "metric_source"`);
    }
}
