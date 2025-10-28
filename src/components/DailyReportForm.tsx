import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Calendar, FileText, Clock, Star } from 'lucide-react';

export const DailyReportForm = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    report_date: new Date().toISOString().split('T')[0],
    tasks_completed: '',
    challenges_faced: '',
    hours_worked: '',
    productivity_rating: 3,
    notes: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('daily_reports')
        .upsert({
          user_id: user.id,
          report_date: formData.report_date,
          tasks_completed: formData.tasks_completed,
          challenges_faced: formData.challenges_faced,
          hours_worked: parseFloat(formData.hours_worked),
          productivity_rating: formData.productivity_rating,
          notes: formData.notes,
        });

      if (error) throw error;

      toast.success('Daily report submitted successfully');
      setFormData({
        report_date: new Date().toISOString().split('T')[0],
        tasks_completed: '',
        challenges_faced: '',
        hours_worked: '',
        productivity_rating: 3,
        notes: '',
      });
    } catch (error) {
      toast.error('Failed to submit daily report');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Daily Report
        </CardTitle>
        <CardDescription>Submit your daily work summary</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="report_date" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Report Date
            </Label>
            <Input
              id="report_date"
              type="date"
              value={formData.report_date}
              onChange={(e) => setFormData({ ...formData, report_date: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="tasks_completed">Tasks Completed</Label>
            <Textarea
              id="tasks_completed"
              placeholder="List the tasks you completed today..."
              value={formData.tasks_completed}
              onChange={(e) => setFormData({ ...formData, tasks_completed: e.target.value })}
              required
              rows={3}
            />
          </div>

          <div>
            <Label htmlFor="hours_worked" className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Hours Worked
            </Label>
            <Input
              id="hours_worked"
              type="number"
              step="0.5"
              min="0"
              max="24"
              placeholder="8.0"
              value={formData.hours_worked}
              onChange={(e) => setFormData({ ...formData, hours_worked: e.target.value })}
              required
            />
          </div>

          <div>
            <Label htmlFor="productivity_rating" className="flex items-center gap-2">
              <Star className="h-4 w-4" />
              Productivity Rating (1-5)
            </Label>
            <div className="flex gap-2 mt-2">
              {[1, 2, 3, 4, 5].map((rating) => (
                <Button
                  key={rating}
                  type="button"
                  variant={formData.productivity_rating === rating ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFormData({ ...formData, productivity_rating: rating })}
                >
                  {rating}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="challenges_faced">Challenges Faced (Optional)</Label>
            <Textarea
              id="challenges_faced"
              placeholder="Describe any challenges or blockers..."
              value={formData.challenges_faced}
              onChange={(e) => setFormData({ ...formData, challenges_faced: e.target.value })}
              rows={2}
            />
          </div>

          <div>
            <Label htmlFor="notes">Additional Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes or comments..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={2}
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Submitting...' : 'Submit Report'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
