-- DropForeignKey
ALTER TABLE "platformdb"."Task" DROP CONSTRAINT "Task_projectId_fkey";

-- AddForeignKey
ALTER TABLE "platformdb"."Task" ADD CONSTRAINT "Task_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "platformdb"."Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
