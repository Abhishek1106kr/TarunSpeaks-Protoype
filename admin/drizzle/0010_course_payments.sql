ALTER TYPE "public"."lead_source" ADD VALUE 'course-payment';--> statement-breakpoint
CREATE TABLE "course_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payment_id" text NOT NULL,
	"order_id" text,
	"amount" numeric(12, 2) NOT NULL,
	"course" text NOT NULL,
	"batch" text,
	"scholarship_off" numeric(12, 2),
	"via" text,
	"contact_id" uuid,
	"lead_id" uuid,
	"inbox_item_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "course_payments" ADD CONSTRAINT "course_payments_contact_id_contacts_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contacts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_payments" ADD CONSTRAINT "course_payments_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_payments" ADD CONSTRAINT "course_payments_inbox_item_id_inbox_items_id_fk" FOREIGN KEY ("inbox_item_id") REFERENCES "public"."inbox_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "course_payments_payment_idx" ON "course_payments" USING btree ("payment_id");--> statement-breakpoint
CREATE INDEX "course_payments_contact_idx" ON "course_payments" USING btree ("contact_id");