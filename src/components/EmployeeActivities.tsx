import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Globe, Clock, Activity, ExternalLink } from 'lucide-react';
import { format, isToday, startOfDay, endOfDay } from 'date-fns';

interface BrowserActivity {
  id: string;
  user_id: string;
  activity_type: string;
  url: string | null;
  title: string | null;
  domain: string | null;
  duration_seconds: number | null;
  timestamp: string;
  metadata: any;
}

interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
}

export const EmployeeActivities = () => {
  const [activities, setActivities] = useState<BrowserActivity[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [selectedUser, setSelectedUser] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('today');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfiles();
    fetchActivities();

    // Subscribe to realtime updates
    const channel = supabase
      .channel('browser-activities-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'browser_activities',
        },
        () => {
          fetchActivities();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedUser, dateFilter]);

  const fetchProfiles = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email');

    if (!error && data) {
      const profileMap = data.reduce((acc, profile) => {
        acc[profile.id] = profile;
        return acc;
      }, {} as Record<string, Profile>);
      setProfiles(profileMap);
    }
  };

  const fetchActivities = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('browser_activities')
        .select('*')
        .order('timestamp', { ascending: false });

      // Filter by user
      if (selectedUser !== 'all') {
        query = query.eq('user_id', selectedUser);
      }

      // Filter by date
      const now = new Date();
      if (dateFilter === 'today') {
        query = query
          .gte('timestamp', startOfDay(now).toISOString())
          .lte('timestamp', endOfDay(now).toISOString());
      } else if (dateFilter === 'week') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        query = query.gte('timestamp', weekAgo.toISOString());
      }

      const { data, error } = await query.limit(500);

      if (error) throw error;
      setActivities(data || []);
    } catch (error) {
      console.error('Error fetching activities:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'site_visited':
        return <ExternalLink className="h-4 w-4" />;
      case 'tab_opened':
        return <Globe className="h-4 w-4" />;
      case 'app_focus':
      case 'app_blur':
        return <Activity className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const getActivityColor = (type: string) => {
    switch (type) {
      case 'site_visited':
        return 'bg-blue-500/10 text-blue-500';
      case 'tab_opened':
        return 'bg-green-500/10 text-green-500';
      case 'app_focus':
        return 'bg-purple-500/10 text-purple-500';
      case 'app_blur':
        return 'bg-gray-500/10 text-gray-500';
      default:
        return 'bg-orange-500/10 text-orange-500';
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return 'N/A';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  // Group activities by domain
  const activityByDomain = activities.reduce((acc, activity) => {
    const domain = activity.domain || 'Unknown';
    if (!acc[domain]) {
      acc[domain] = { count: 0, totalDuration: 0 };
    }
    acc[domain].count++;
    acc[domain].totalDuration += activity.duration_seconds || 0;
    return acc;
  }, {} as Record<string, { count: number; totalDuration: number }>);

  const topDomains = Object.entries(activityByDomain)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4">
        <Select value={selectedUser} onValueChange={setSelectedUser}>
          <SelectTrigger className="w-full sm:w-[250px]">
            <SelectValue placeholder="Select employee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Employees</SelectItem>
            {Object.entries(profiles).map(([id, profile]) => (
              <SelectItem key={id} value={id}>
                {profile.full_name || profile.email}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={dateFilter} onValueChange={setDateFilter}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Select time range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="all">All Time</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="timeline">Activity Timeline</TabsTrigger>
          <TabsTrigger value="sites">Top Sites</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Activity Timeline</CardTitle>
              <CardDescription>
                Real-time tracking of all employee activities during work hours
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px] pr-4">
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Loading activities...
                  </div>
                ) : activities.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No activities recorded yet
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activities.map((activity) => (
                      <div
                        key={activity.id}
                        className="flex items-start gap-4 p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                      >
                        <div className={`p-2 rounded-lg ${getActivityColor(activity.activity_type)}`}>
                          {getActivityIcon(activity.activity_type)}
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex items-center justify-between">
                            <p className="font-medium">
                              {profiles[activity.user_id]?.full_name ||
                                profiles[activity.user_id]?.email ||
                                'Unknown User'}
                            </p>
                            <Badge variant="outline" className="text-xs">
                              {activity.activity_type.replace('_', ' ')}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {activity.title || activity.url || 'No title'}
                          </p>
                          {activity.domain && (
                            <p className="text-xs text-muted-foreground">
                              {activity.domain}
                            </p>
                          )}
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {format(new Date(activity.timestamp), 'HH:mm:ss')}
                            </span>
                            {activity.duration_seconds && (
                              <span>Duration: {formatDuration(activity.duration_seconds)}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sites" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Most Visited Sites</CardTitle>
              <CardDescription>
                Top domains accessed during the selected time period
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {topDomains.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No site data available
                  </div>
                ) : (
                  topDomains.map(([domain, stats]) => (
                    <div
                      key={domain}
                      className="flex items-center justify-between p-4 rounded-lg border bg-card"
                    >
                      <div className="flex items-center gap-3">
                        <Globe className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{domain}</p>
                          <p className="text-sm text-muted-foreground">
                            {stats.count} visits
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">
                          {formatDuration(stats.totalDuration)}
                        </p>
                        <p className="text-xs text-muted-foreground">total time</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};
