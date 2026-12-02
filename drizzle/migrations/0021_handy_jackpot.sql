CREATE TABLE "taxonomy_occupation_skill" (
	"id" text PRIMARY KEY NOT NULL,
	"occupation_id" text NOT NULL,
	"skill_id" text NOT NULL,
	"suggested_proficiency" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "taxonomy_occupation_skill_proficiency_check" CHECK ("taxonomy_occupation_skill"."suggested_proficiency" IS NULL OR "taxonomy_occupation_skill"."suggested_proficiency" IN ('learning', 'capable', 'advanced')),
	CONSTRAINT "taxonomy_occupation_skill_distinct_terms_check" CHECK ("taxonomy_occupation_skill"."occupation_id" <> "taxonomy_occupation_skill"."skill_id")
);
--> statement-breakpoint
CREATE TABLE "taxonomy_term" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"parent_id" text,
	"slug" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"classification_scheme" text,
	"external_code" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "taxonomy_term_kind_check" CHECK ("taxonomy_term"."kind" IN ('industry', 'occupation', 'skill_category', 'skill')),
	CONSTRAINT "taxonomy_term_label_length_check" CHECK (char_length("taxonomy_term"."label") BETWEEN 2 AND 120),
	CONSTRAINT "taxonomy_term_slug_format_check" CHECK ("taxonomy_term"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "taxonomy_term_external_pair_check" CHECK (("taxonomy_term"."classification_scheme" IS NULL) = ("taxonomy_term"."external_code" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "taxonomy_occupation_skill" ADD CONSTRAINT "taxonomy_occupation_skill_occupation_id_taxonomy_term_id_fk" FOREIGN KEY ("occupation_id") REFERENCES "public"."taxonomy_term"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_occupation_skill" ADD CONSTRAINT "taxonomy_occupation_skill_skill_id_taxonomy_term_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."taxonomy_term"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_occupation_skill" ADD CONSTRAINT "taxonomy_occupation_skill_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_term" ADD CONSTRAINT "taxonomy_term_parent_id_taxonomy_term_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."taxonomy_term"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_term" ADD CONSTRAINT "taxonomy_term_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_occupation_skill_unique" ON "taxonomy_occupation_skill" USING btree ("occupation_id","skill_id");--> statement-breakpoint
CREATE INDEX "taxonomy_occupation_skill_skill_idx" ON "taxonomy_occupation_skill" USING btree ("skill_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_term_slug_unique" ON "taxonomy_term" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "taxonomy_term_external_code_unique" ON "taxonomy_term" USING btree ("classification_scheme","external_code") WHERE "taxonomy_term"."classification_scheme" IS NOT NULL AND "taxonomy_term"."external_code" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "taxonomy_term_kind_active_label_idx" ON "taxonomy_term" USING btree ("kind","is_active","label");--> statement-breakpoint
CREATE INDEX "taxonomy_term_parent_idx" ON "taxonomy_term" USING btree ("parent_id");