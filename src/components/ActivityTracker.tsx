import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export const ActivityTracker = () => {
  const { user } = useAuth();
  const lastActivityRef = useRef<string>('');
  const focusTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!user) return;

    // Track page visibility changes
    const handleVisibilityChange = async () => {
      const activityType = document.hidden ? 'app_blur' : 'app_focus';
      
      if (!document.hidden) {
        focusTimeRef.current = Date.now();
      } else {
        const durationSeconds = Math.floor((Date.now() - focusTimeRef.current) / 1000);
        await logActivity('app_focus', window.location.href, document.title, durationSeconds);
      }

      await logActivity(activityType, window.location.href, document.title);
    };

    // Track route changes
    const handleRouteChange = async () => {
      const currentUrl = window.location.href;
      if (lastActivityRef.current !== currentUrl) {
        await logActivity('tab_opened', currentUrl, document.title);
        lastActivityRef.current = currentUrl;
      }
    };

    // Track external links clicked
    const handleLinkClick = async (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const link = target.closest('a');
      
      if (link && link.href && !link.href.startsWith(window.location.origin)) {
        await logActivity('site_visited', link.href, link.textContent || 'External Link');
      }
    };

    const logActivity = async (
      activityType: string,
      url: string,
      title: string,
      durationSeconds?: number
    ) => {
      try {
        const domain = new URL(url).hostname;
        
        await supabase.from('browser_activities').insert({
          user_id: user.id,
          activity_type: activityType,
          url,
          title,
          domain,
          duration_seconds: durationSeconds,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Error logging activity:', error);
      }
    };

    // Initial log
    logActivity('app_focus', window.location.href, document.title);

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('popstate', handleRouteChange);
    document.addEventListener('click', handleLinkClick);

    // Track periodic activity (every 5 minutes when active)
    const activityInterval = setInterval(() => {
      if (!document.hidden) {
        logActivity('app_focus', window.location.href, document.title);
      }
    }, 5 * 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('popstate', handleRouteChange);
      document.removeEventListener('click', handleLinkClick);
      clearInterval(activityInterval);
    };
  }, [user]);

  return null;
};
