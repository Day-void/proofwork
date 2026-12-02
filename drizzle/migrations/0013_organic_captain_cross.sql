CREATE TABLE "learner_skill" (
	"id" text PRIMARY KEY NOT NULL,
	"learner_id" text NOT NULL,
	"name" text NOT NULL,
	"industry" text,
	"occupation" text,
	"proficiency" text DEFAULT 'learning' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "learner_skill" ADD CONSTRAINT "learner_skill_learner_id_user_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "learner_skill_owner_name_unique" ON "learner_skill" USING btree ("learner_id","name");--> statement-breakpoint
CREATE INDEX "learner_skill_owner_idx" ON "learner_skill" USING btree ("learner_id");--> statement-breakpoint
CREATE INDEX "learner_skill_industry_idx" ON "learner_skill" USING btree ("industry");