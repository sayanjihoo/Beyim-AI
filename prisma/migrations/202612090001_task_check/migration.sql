-- Service result of a task: correct on the first try and the number of attempts. No answers are stored.
ALTER TABLE "Task" ADD COLUMN "autoCheck" JSONB;
