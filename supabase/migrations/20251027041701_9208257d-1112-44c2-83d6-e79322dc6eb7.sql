-- Allow users to insert their own location tracks when tracking is enabled
CREATE POLICY "Users can insert own locations when tracking enabled"
ON location_tracks
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id 
  AND EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() 
    AND track_location = true
  )
);