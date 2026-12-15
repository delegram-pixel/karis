-- Mentions are publishing metadata, not post text. YouTube only turns a handle
-- into a linked mention when it is picked from the composer's dropdown, so a
-- pasted "@handle" is dead text. The body stays clean; the intended tags live
-- on the post and are shown as a checklist during manual publishing.
ALTER TABLE "Post"
  ADD COLUMN "mentions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
