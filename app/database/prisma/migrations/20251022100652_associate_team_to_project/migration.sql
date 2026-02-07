-- AlterTable
ALTER TABLE "platformdb"."Project" ADD COLUMN     "teamId" UUID;

-- AddForeignKey
ALTER TABLE "platformdb"."Project" ADD CONSTRAINT "Project_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "platformdb"."Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
