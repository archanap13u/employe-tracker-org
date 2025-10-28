-- Create daily reports table for employee submissions
CREATE TABLE public.daily_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  report_date DATE NOT NULL,
  tasks_completed TEXT NOT NULL,
  challenges_faced TEXT,
  hours_worked NUMERIC NOT NULL,
  productivity_rating INTEGER CHECK (productivity_rating >= 1 AND productivity_rating <= 5),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id, report_date)
);

-- Enable RLS
ALTER TABLE public.daily_reports ENABLE ROW LEVEL SECURITY;

-- Users can insert their own daily reports
CREATE POLICY "Users can insert own daily reports"
ON public.daily_reports
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can view their own daily reports
CREATE POLICY "Users can view own daily reports"
ON public.daily_reports
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Users can update their own daily reports
CREATE POLICY "Users can update own daily reports"
ON public.daily_reports
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Admins can view all daily reports
CREATE POLICY "Admins can view all daily reports"
ON public.daily_reports
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for better query performance
CREATE INDEX idx_daily_reports_user_date ON public.daily_reports(user_id, report_date DESC);
CREATE INDEX idx_daily_reports_date ON public.daily_reports(report_date DESC);