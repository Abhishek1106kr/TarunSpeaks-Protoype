CREATE TABLE "inbox_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" "lead_source" NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"contact_id" uuid,
	"lead_id" uuid,
	"activity_id" uuid,
	"read_at" timestamp with time zone,
	"read_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "engagements" ADD COLUMN "venue" text;--> statement-breakpoint
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_read_by_users_id_fk" FOREIGN KEY ("read_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inbox_unread_idx" ON "inbox_items" USING btree ("read_at","created_at");--> statement-breakpoint
CREATE INDEX "inbox_lead_idx" ON "inbox_items" USING btree ("lead_id");
--> statement-breakpoint
-- Backfill: every earlier website submission becomes an inbox item, already marked read.
INSERT INTO "inbox_items" ("source", "subject", "body", "payload", "contact_id", "lead_id", "activity_id", "read_at", "created_at")
SELECT l."source", l."title", a."body", COALESCE(l."details" -> 'raw', '{}'::jsonb), a."contact_id", a."lead_id", a."id", a."created_at", a."created_at"
FROM "activities" a JOIN "leads" l ON l."id" = a."lead_id"
WHERE a."kind" = 'intake';
