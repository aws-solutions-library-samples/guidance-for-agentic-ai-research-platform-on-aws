-- CreateTable
CREATE TABLE "platformdb"."ProjectMessages" (
    "id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "ProjectMessages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platformdb"."ProjectAgentMessage" (
    "id" UUID NOT NULL,
    "messages" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "projectId" TEXT NOT NULL,

    CONSTRAINT "ProjectAgentMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectAgentMessage_projectId_key" ON "platformdb"."ProjectAgentMessage"("projectId");

-- AddForeignKey
ALTER TABLE "platformdb"."ProjectMessages" ADD CONSTRAINT "ProjectMessages_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "platformdb"."Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platformdb"."ProjectAgentMessage" ADD CONSTRAINT "ProjectAgentMessage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "platformdb"."Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
