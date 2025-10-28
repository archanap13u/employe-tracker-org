-- Drop existing policies for location_tracks that allow user inserts
DROP POLICY IF EXISTS "Users can insert own locations" ON public.location_tracks;

-- Only admins can insert location tracks
CREATE POLICY "Only admins can insert location tracks" 
ON public.location_tracks 
FOR INSERT 
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));