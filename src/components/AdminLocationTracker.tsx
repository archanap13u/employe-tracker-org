import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin, Users, Radio } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface UserLocation {
  id: string;
  user_id: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  speed: number | null;
  heading: number | null;
  tracked_at: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
}

export const AdminLocationTracker = () => {
  const [locations, setLocations] = useState<UserLocation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLocations = async () => {
    // Fetch locations
    const { data: locationData, error: locationError } = await supabase
      .from('location_tracks')
      .select('*')
      .order('tracked_at', { ascending: false })
      .limit(50);

    if (locationError) {
      toast.error('Failed to fetch location data');
      setLoading(false);
      return;
    }

    // Fetch profiles
    const userIds = [...new Set(locationData?.map(l => l.user_id) || [])];
    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', userIds);

    // Merge data
    const profileMap = new Map(profileData?.map(p => [p.id, p]) || []);
    const mergedData = locationData?.map(loc => ({
      ...loc,
      profiles: profileMap.get(loc.user_id) || null
    })) || [];

    setLocations(mergedData as UserLocation[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchLocations();

    // Subscribe to real-time location updates
    const channel = supabase
      .channel('location_tracking')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'location_tracks'
        },
        (payload) => {
          console.log('New location:', payload);
          fetchLocations(); // Refetch to get profile data
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Group locations by user
  const groupedLocations = locations.reduce((acc, loc) => {
    if (!acc[loc.user_id]) {
      acc[loc.user_id] = [];
    }
    acc[loc.user_id].push(loc);
    return acc;
  }, {} as Record<string, UserLocation[]>);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Radio className="h-5 w-5 text-primary animate-pulse" />
          Live User Tracking
        </CardTitle>
        <CardDescription>
          Real-time location monitoring for all tracked users
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-muted-foreground">Loading location data...</p>
        ) : Object.keys(groupedLocations).length === 0 ? (
          <p className="text-muted-foreground">No location data available</p>
        ) : (
          <div className="space-y-4">
            {Object.entries(groupedLocations).map(([userId, userLocations]) => {
              const latest = userLocations[0];
              const userName = latest.profiles?.full_name || latest.profiles?.email || 'Unknown User';
              const timeSinceUpdate = new Date().getTime() - new Date(latest.tracked_at).getTime();
              const isRecent = timeSinceUpdate < 300000; // Less than 5 minutes

              return (
                <div
                  key={userId}
                  className={`p-4 rounded-lg border ${
                    isRecent ? 'bg-primary/5 border-primary/30' : 'bg-muted/50 border-border'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">{userName}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(latest.tracked_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    {isRecent && (
                      <span className="flex items-center gap-1 text-xs text-primary">
                        <span className="h-2 w-2 bg-primary rounded-full animate-pulse"></span>
                        Active
                      </span>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 font-mono text-sm">
                      <MapPin className="h-4 w-4 text-secondary" />
                      <span>
                        {latest.latitude.toFixed(6)}, {latest.longitude.toFixed(6)}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                      <div>Accuracy: {latest.accuracy.toFixed(0)}m</div>
                      {latest.altitude && <div>Altitude: {latest.altitude.toFixed(0)}m</div>}
                      {latest.speed && <div>Speed: {(latest.speed * 3.6).toFixed(1)} km/h</div>}
                      <div>Updates: {userLocations.length}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
