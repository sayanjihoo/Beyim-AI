-- CreateTable
CREATE TABLE "Student" (
    "code" TEXT NOT NULL PRIMARY KEY,
    "reading" TEXT NOT NULL,
    "visualSupport" BOOLEAN NOT NULL,
    "attentionMinutes" INTEGER NOT NULL,
    "answerFormat" TEXT NOT NULL,
    "quietSound" BOOLEAN NOT NULL,
    "calmColors" BOOLEAN NOT NULL,
    "interestTheme" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'kk'
);

-- CreateTable
CREATE TABLE "Lesson" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "studentCode" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "skill" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "schedule" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "Lesson_studentCode_fkey" FOREIGN KEY ("studentCode") REFERENCES "Student" ("code") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lessonId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "content" JSONB NOT NULL,
    "outcome" TEXT,
    CONSTRAINT "Task_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ParentCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lessonId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "content" JSONB NOT NULL,
    CONSTRAINT "ParentCard_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Lesson_studentCode_sequence_key" ON "Lesson"("studentCode", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "Task_lessonId_position_key" ON "Task"("lessonId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ParentCard_lessonId_key" ON "ParentCard"("lessonId");

-- CreateIndex
CREATE UNIQUE INDEX "ParentCard_tokenHash_key" ON "ParentCard"("tokenHash");

