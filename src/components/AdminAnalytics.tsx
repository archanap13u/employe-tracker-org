import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Download, TrendingUp, Users, Clock, BarChart3 } from 'lucide-react';
import { format } from 'date-fns';

interface AnalyticsData {
  totalEmployees: number;
  avgHoursWorked: number;
  avgProductivity: number;
  totalActivities: number;
  employeeReports: any[];
  activitySummary: any[];
}

export const AdminAnalytics = () => {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    totalEmployees: 0,
    avgHoursWorked: 0,
    avgProductivity: 0,
    totalActivities: 0,
    employeeReports: [],
    activitySummary: [],
  });

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      // Fetch daily reports
      const { data: reports, error: reportsError } = await supabase
        .from('daily_reports')
        .select('*, profiles(full_name, email)')
        .gte('report_date', weekAgo)
        .order('report_date', { ascending: false });

      if (reportsError) throw reportsError;

      // Fetch browser activities
      const { data: activities, error: activitiesError } = await supabase
        .from('browser_activities')
        .select('*')
        .gte('timestamp', weekAgo);

      if (activitiesError) throw activitiesError;

      // Fetch time sessions
      const { data: sessions, error: sessionsError } = await supabase
        .from('time_sessions')
        .select('*')
        .gte('started_at', weekAgo);

      if (sessionsError) throw sessionsError;

      // Calculate metrics
      const uniqueEmployees = new Set(reports?.map(r => r.user_id) || []).size;
      const avgHours = reports?.reduce((sum, r) => sum + Number(r.hours_worked), 0) / (reports?.length || 1);
      const avgProd = reports?.reduce((sum, r) => sum + r.productivity_rating, 0) / (reports?.length || 1);

      // Activity summary by domain
      const domainStats: Record<string, number> = {};
      activities?.forEach(a => {
        if (a.domain) {
          domainStats[a.domain] = (domainStats[a.domain] || 0) + 1;
        }
      });

      const activitySummary = Object.entries(domainStats)
        .map(([domain, count]) => ({ domain, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      setAnalytics({
        totalEmployees: uniqueEmployees,
        avgHoursWorked: avgHours,
        avgProductivity: avgProd,
        totalActivities: activities?.length || 0,
        employeeReports: reports || [],
        activitySummary,
      });
    } catch (error) {
      toast.error('Failed to fetch analytics');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const exportAnalytics = async (format: 'json' | 'csv') => {
    try {
      let content: string;
      let filename: string;
      let type: string;

      const exportData = {
        summary: {
          totalEmployees: analytics.totalEmployees,
          avgHoursWorked: analytics.avgHoursWorked.toFixed(2),
          avgProductivity: analytics.avgProductivity.toFixed(2),
          totalActivities: analytics.totalActivities,
          exportedAt: new Date().toISOString(),
        },
        reports: analytics.employeeReports.map(r => ({
          employee: r.profiles?.full_name || r.profiles?.email,
          date: r.report_date,
          tasks: r.tasks_completed,
          hours: r.hours_worked,
          productivity: r.productivity_rating,
          challenges: r.challenges_faced,
        })),
        topSites: analytics.activitySummary,
      };

      if (format === 'json') {
        content = JSON.stringify(exportData, null, 2);
        filename = `analytics-report-${Date.now()}.json`;
        type = 'application/json';
      } else {
        // CSV format
        const csvRows = [
          ['Analytics Summary Report', '', '', '', ''],
          ['Metric', 'Value', '', '', ''],
          ['Total Employees', analytics.totalEmployees.toString(), '', '', ''],
          ['Avg Hours Worked', analytics.avgHoursWorked.toFixed(2), '', '', ''],
          ['Avg Productivity', analytics.avgProductivity.toFixed(2), '', '', ''],
          ['Total Activities', analytics.totalActivities.toString(), '', '', ''],
          ['', '', '', '', ''],
          ['Employee Reports', '', '', '', ''],
          ['Employee', 'Date', 'Hours', 'Productivity', 'Tasks'],
          ...analytics.employeeReports.map(r => [
            r.profiles?.full_name || r.profiles?.email || 'Unknown',
            r.report_date,
            r.hours_worked.toString(),
            r.productivity_rating.toString(),
            r.tasks_completed.replace(/,/g, ';'),
          ]),
        ];
        content = csvRows.map(row => row.join(',')).join('\n');
        filename = `analytics-report-${Date.now()}.csv`;
        type = 'text/csv';
      }

      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`Analytics exported as ${format.toUpperCase()}`);
    } catch (error) {
      toast.error('Failed to export analytics');
      console.error(error);
    }
  };

  if (loading) {
    return <div className="p-8">Loading analytics...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalEmployees}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Avg Hours/Day</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.avgHoursWorked.toFixed(1)}h</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Avg Productivity</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.avgProductivity.toFixed(1)}/5</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Activities</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.totalActivities}</div>
          </CardContent>
        </Card>
      </div>

      {/* Export Buttons */}
      <Card>
        <CardHeader>
          <CardTitle>Export Reports</CardTitle>
          <CardDescription>Download comprehensive analytics reports</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-4">
          <Button onClick={() => exportAnalytics('json')} variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export JSON
          </Button>
          <Button onClick={() => exportAnalytics('csv')} variant="outline">
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </CardContent>
      </Card>

      {/* Top Sites */}
      <Card>
        <CardHeader>
          <CardTitle>Top Visited Sites</CardTitle>
          <CardDescription>Most accessed domains this week</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {analytics.activitySummary.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-2 rounded-md hover:bg-accent">
                <span className="font-medium">{item.domain}</span>
                <span className="text-sm text-muted-foreground">{item.count} visits</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Reports */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Daily Reports</CardTitle>
          <CardDescription>Latest employee submissions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {analytics.employeeReports.slice(0, 10).map((report) => (
              <div key={report.id} className="border rounded-lg p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold">{report.profiles?.full_name || report.profiles?.email}</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(report.report_date), 'MMM dd, yyyy')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">{report.hours_worked}h</p>
                    <p className="text-sm text-muted-foreground">
                      Rating: {report.productivity_rating}/5
                    </p>
                  </div>
                </div>
                <div className="text-sm">
                  <p className="font-medium">Tasks:</p>
                  <p className="text-muted-foreground">{report.tasks_completed}</p>
                </div>
                {report.challenges_faced && (
                  <div className="text-sm">
                    <p className="font-medium">Challenges:</p>
                    <p className="text-muted-foreground">{report.challenges_faced}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
