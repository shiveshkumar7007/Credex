ALTER TABLE "leads" ADD COLUMN "intent" text DEFAULT 'report' NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "email_status" text DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "email_sent_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "leads_email_report_intent_idx" ON "leads" USING btree ("email","report_id","intent");