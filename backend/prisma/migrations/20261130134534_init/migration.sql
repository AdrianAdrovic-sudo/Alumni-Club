-- DropIndex
DROP INDEX "idx_posts_is_approved";

-- AlterTable
ALTER TABLE "contact_inquiries" ALTER COLUMN "full_name" SET DATA TYPE VARCHAR(255);

-- AlterTable
ALTER TABLE "posts" ALTER COLUMN "category" SET DATA TYPE TEXT,
ALTER COLUMN "read_time" SET DATA TYPE TEXT,
ALTER COLUMN "short_desc" SET DATA TYPE TEXT,
ALTER COLUMN "title" SET DATA TYPE TEXT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "defense_date" DATE,
ADD COLUMN     "mentor_first_name" VARCHAR(100),
ADD COLUMN     "mentor_last_name" VARCHAR(100),
ADD COLUMN     "thesis_document_url" VARCHAR(255),
ADD COLUMN     "thesis_title" VARCHAR(255),
ADD COLUMN     "thesis_type" VARCHAR(50);
