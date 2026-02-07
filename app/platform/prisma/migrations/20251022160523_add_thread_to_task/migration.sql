-- AlterTable
ALTER TABLE "platformdb"."Task" ADD COLUMN     "threadId" UUID;

-- AddForeignKey
ALTER TABLE "platformdb"."Task" ADD CONSTRAINT "Task_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "platformdb"."Thread"("id") ON DELETE SET NULL ON UPDATE CASCADE;
