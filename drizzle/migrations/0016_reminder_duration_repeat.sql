ALTER TABLE public.reminders ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 15;
ALTER TABLE public.reminders ADD COLUMN IF NOT EXISTS repeat text;
COMMENT ON COLUMN public.reminders.repeat IS 'ONCE, DAILY, WEEKLY, MONTHLY, YEARLY; null = legacy (dated => once, otherwise weekly by weekdays)';