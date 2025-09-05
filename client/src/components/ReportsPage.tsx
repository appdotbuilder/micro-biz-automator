import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { trpc } from '@/utils/trpc';
import type { User, WeeklyReport } from '../../../server/src/schema';

interface ReportsPageProps {
  user: User;
}

export function ReportsPage({ user }: ReportsPageProps) {
  const [weeklyReport, setWeeklyReport] = useState<WeeklyReport | null>(null);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Get current week start (Monday)
  const getCurrentWeekStart = () => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Adjust for Sunday
    const monday = new Date(today.setDate(diff));
    return monday.toISOString().split('T')[0];
  };

  useEffect(() => {
    setSelectedWeekStart(getCurrentWeekStart());
  }, []);

  const loadWeeklyReport = useCallback(async (weekStart: string) => {
    if (!weekStart) return;
    
    setIsLoading(true);
    try {
      const report = await trpc.getWeeklyReport.query({
        userId: user.id,
        weekStart: new Date(weekStart)
      });
      setWeeklyReport(report);
    } catch (error) {
      console.error('Failed to load weekly report:', error);
    } finally {
      setIsLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    if (selectedWeekStart) {
      loadWeeklyReport(selectedWeekStart);
    }
  }, [selectedWeekStart, loadWeeklyReport]);

  const handleExportCsv = async () => {
    if (!selectedWeekStart) return;
    
    setIsExporting(true);
    try {
      await trpc.exportReportCsv.mutate({
        userId: user.id,
        weekStart: new Date(selectedWeekStart)
      });
      
      // Placeholder for CSV download
      alert(`📊 CSV Export Placeholder:\n\nWould download CSV file for week of ${new Date(selectedWeekStart).toLocaleDateString()} containing:\n\n- Daily earnings breakdown\n- Session details\n- Outstanding payments\n- Tax information\n\nPerfect for sharing with accountants!`);
    } catch (error) {
      console.error('Failed to export CSV:', error);
      alert('Failed to export CSV. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const getWeekDateRange = (weekStart: Date, weekEnd: Date) => {
    return `${weekStart.toLocaleDateString()} - ${weekEnd.toLocaleDateString()}`;
  };

  const getDayName = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  return (
    <div className="p-4 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">📊 Reports & Analytics</h1>
        <p className="text-gray-600">Track your business performance over time</p>
      </div>

      {/* Week Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Report Week</CardTitle>
          <CardDescription>Choose a week to view detailed analytics</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-4">
            <div className="flex-1">
              <Label htmlFor="weekStart">Week Starting (Monday)</Label>
              <Input
                id="weekStart"
                type="date"
                value={selectedWeekStart}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSelectedWeekStart(e.target.value)}
              />
            </div>
            <Button 
              onClick={handleExportCsv}
              disabled={isExporting || !weeklyReport}
              variant="outline"
              className="mt-6"
            >
              {isExporting ? 'Exporting...' : '📊 Export CSV'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading report...</p>
        </div>
      ) : weeklyReport ? (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6 text-center">
                <div className="text-2xl mb-2">💰</div>
                <div className="text-2xl font-bold text-green-600">
                  ${weeklyReport.total_earnings.toFixed(2)}
                </div>
                <p className="text-sm text-gray-600">Total Earnings</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 text-center">
                <div className="text-2xl mb-2">⏳</div>
                <div className="text-2xl font-bold text-orange-600">
                  ${weeklyReport.total_pending.toFixed(2)}
                </div>
                <p className="text-sm text-gray-600">Pending Payments</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 text-center">
                <div className="text-2xl mb-2">✅</div>
                <div className="text-2xl font-bold text-blue-600">
                  {weeklyReport.completed_sessions}
                </div>
                <p className="text-sm text-gray-600">Completed Sessions</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6 text-center">
                <div className="text-2xl mb-2">❌</div>
                <div className="text-2xl font-bold text-red-600">
                  {weeklyReport.cancelled_sessions}
                </div>
                <p className="text-sm text-gray-600">Cancelled Sessions</p>
              </CardContent>
            </Card>
          </div>

          {/* Week Range */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <span>📅</span>
                <span>Week Overview</span>
              </CardTitle>
              <CardDescription>
                {getWeekDateRange(weeklyReport.week_start, weeklyReport.week_end)}
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Daily Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Daily Breakdown</CardTitle>
              <CardDescription>Performance by day of the week</CardDescription>
            </CardHeader>
            <CardContent>
              {weeklyReport.daily_breakdown.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <span className="text-4xl mb-2 block">📈</span>
                  <p>No activity recorded for this week</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {weeklyReport.daily_breakdown.map((day, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <div className="w-12 text-center">
                          <div className="font-semibold">{getDayName(day.date)}</div>
                          <div className="text-xs text-gray-500">
                            {day.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </div>
                        </div>
                        <div className="flex-1">
                          <div className="text-sm text-gray-600">
                            {day.sessions_count} session{day.sessions_count !== 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg text-green-600">
                          ${day.earnings.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Performance Insights */}
          <Card>
            <CardHeader>
              <CardTitle>📈 Insights</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                  <span>Average Daily Earnings:</span>
                  <span className="font-bold">
                    ${(weeklyReport.total_earnings / 7).toFixed(2)}
                  </span>
                </div>
                
                <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                  <span>Session Completion Rate:</span>
                  <span className="font-bold">
                    {weeklyReport.completed_sessions + weeklyReport.cancelled_sessions > 0
                      ? Math.round((weeklyReport.completed_sessions / (weeklyReport.completed_sessions + weeklyReport.cancelled_sessions)) * 100)
                      : 0}%
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-yellow-50 rounded-lg">
                  <span>Payment Collection Rate:</span>
                  <span className="font-bold">
                    {weeklyReport.total_earnings + weeklyReport.total_pending > 0
                      ? Math.round((weeklyReport.total_earnings / (weeklyReport.total_earnings + weeklyReport.total_pending)) * 100)
                      : 0}%
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Export Options */}
          <Card>
            <CardHeader>
              <CardTitle>📊 Export Options</CardTitle>
              <CardDescription>Share your reports with accountants or for record keeping</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex space-x-4">
                <Button 
                  onClick={handleExportCsv}
                  disabled={isExporting}
                  className="flex items-center space-x-2"
                >
                  <span>📊</span>
                  <span>{isExporting ? 'Exporting...' : 'Export CSV for Accountant'}</span>
                </Button>
                
                <Button 
                  variant="outline"
                  onClick={() => window.print()}
                  className="flex items-center space-x-2"
                >
                  <span>🖨️</span>
                  <span>Print Report</span>
                </Button>
              </div>
              
              <div className="mt-4 text-sm text-gray-600">
                <p>💡 <strong>Pro Tip:</strong> CSV exports include detailed transaction data perfect for tax preparation and business analysis.</p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-4xl mb-4">📊</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">Select a week to view report</h3>
            <p className="text-gray-600">Choose a week from the selector above to see detailed analytics</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}