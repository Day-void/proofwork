CREATE TABLE "notification" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"category" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"href" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_category_check" CHECK ("notification"."category" IN ('application', 'opportunity', 'verification', 'assessment', 'account')),
	CONSTRAINT "notification_title_length_check" CHECK (char_length("notification"."title") BETWEEN 1 AND 160),
	CONSTRAINT "notification_body_length_check" CHECK (char_length("notification"."body") BETWEEN 1 AND 500),
	CONSTRAINT "notification_href_internal_check" CHECK ("notification"."href" LIKE '/%' AND "notification"."href" NOT LIKE '//%')
);
--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notification_user_dedupe_unique" ON "notification" USING btree ("user_id","dedupe_key");--> statement-breakpoint
CREATE INDEX "notification_user_created_idx" ON "notification" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "notification_user_unread_idx" ON "notification" USING btree ("user_id","read_at");