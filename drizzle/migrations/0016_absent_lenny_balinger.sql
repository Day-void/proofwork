CREATE TABLE "professional_verification" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"subject_name" text NOT NULL,
	"country" text NOT NULL,
	"registration_number" text,
	"website" text,
	"qualification_title" text,
	"issuer_name" text,
	"evidence_url" text NOT NULL,
	"applicant_note" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professional_verification_kind_check" CHECK ("professional_verification"."kind" IN ('organization', 'assessor')),
	CONSTRAINT "professional_verification_status_check" CHECK ("professional_verification"."status" IN ('pending', 'approved', 'rejected', 'suspended', 'revoked')),
	CONSTRAINT "professional_verification_note_check" CHECK (char_length("professional_verification"."applicant_note") <= 1500),
	CONSTRAINT "professional_verification_subject_check" CHECK (char_length("professional_verification"."subject_name") BETWEEN 2 AND 160),
	CONSTRAINT "professional_verification_country_check" CHECK (char_length("professional_verification"."country") BETWEEN 2 AND 100)
);
--> statement-breakpoint
ALTER TABLE "professional_verification" ADD CONSTRAINT "professional_verification_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "professional_verification" ADD CONSTRAINT "professional_verification_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "professional_verification_user_kind_created_idx" ON "professional_verification" USING btree ("user_id","kind","created_at");--> statement-breakpoint
CREATE INDEX "professional_verification_status_created_idx" ON "professional_verification" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "professional_verification_active_user_kind_unique" ON "professional_verification" USING btree ("user_id","kind") WHERE "professional_verification"."status" IN ('pending', 'approved');