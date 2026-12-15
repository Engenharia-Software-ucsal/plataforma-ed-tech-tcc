CREATE TYPE "public"."ranking_visibility" AS ENUM('hidden', 'nickname', 'name');--> statement-breakpoint
CREATE TABLE "ranking_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"visibility" "ranking_visibility" DEFAULT 'hidden' NOT NULL,
	"nickname" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ranking_preferences" ADD CONSTRAINT "ranking_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;