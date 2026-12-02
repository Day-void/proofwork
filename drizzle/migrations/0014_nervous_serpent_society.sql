CREATE TABLE "opportunity" (
	"id" text PRIMARY KEY NOT NULL,
	"employer_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"industry" text NOT NULL,
	"occupation" text NOT NULL,
	"type" text NOT NULL,
	"work_mode" text NOT NULL,
	"location" text,
	"compensation" text NOT NULL,
	"voluntary" boolean DEFAULT false NOT NULL,
	"required_skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"mandatory_requirements" text NOT NULL,
	"application_deadline" timestamp with time zone,
	"status" text DEFAULT 'draft' NOT NULL,
	"review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opportunity_application" (
	"id" text PRIMARY KEY NOT NULL,
	"opportunity_id" text NOT NULL,
	"candidate_id" text NOT NULL,
	"statement" text NOT NULL,
	"status" text DEFAULT 'submitted' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_employer_id_user_id_fk" FOREIGN KEY ("employer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity" ADD CONSTRAINT "opportunity_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_application" ADD CONSTRAINT "opportunity_application_opportunity_id_opportunity_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunity"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_application" ADD CONSTRAINT "opportunity_application_candidate_id_user_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "opportunity_employer_status_idx" ON "opportunity" USING btree ("employer_id","status");--> statement-breakpoint
CREATE INDEX "opportunity_public_search_idx" ON "opportunity" USING btree ("status","industry","type");--> statement-breakpoint
CREATE UNIQUE INDEX "opportunity_application_candidate_unique" ON "opportunity_application" USING btree ("opportunity_id","candidate_id");--> statement-breakpoint
CREATE INDEX "opportunity_application_candidate_idx" ON "opportunity_application" USING btree ("candidate_id","status");