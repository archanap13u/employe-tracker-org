-- Create browser_activities table to track sites visited and tabs opened
CREATE TABLE public.browser_activities (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  activity_type text NOT NULL, -- 'tab_opened', 'site_visited', 'tab_closed', 'app_focus', 'app_blur'
  url text,
  title text,
  domain text,
  duration_seconds integer,
  timestamp timestamp with time zone NOT NULL DEFAULT now(),
  metadata jsonb,
  created_at timestamp with time zone DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.browser_activities ENABLE ROW LEVEL SECURITY;

-- Users can insert their own activity
CREATE POLICY "Users can insert own browser activity"
ON public.browser_activities
FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can view their own activity
CREATE POLICY "Users can view own browser activity"
ON public.browser_activities
FOR SELECT
USING (auth.uid() = user_id);

-- Admins can view all browser activity
CREATE POLICY "Admins can view all browser activity"
ON public.browser_activities
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Admins can delete browser activity
CREATE POLICY "Admins can delete browser activity"
ON public.browser_activities
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for faster queries
CREATE INDEX idx_browser_activities_user_timestamp ON public.browser_activities(user_id, timestamp DESC);
CREATE INDEX idx_browser_activities_domain ON public.browser_activities(domain);

-- Add realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.browser_activities;