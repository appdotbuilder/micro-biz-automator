import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { User } from '../../../server/src/schema';

type CurrentView = 'dashboard' | 'bookings' | 'payments' | 'reports';

interface NavigationProps {
  user: User;
  currentView: CurrentView;
  onViewChange: (view: CurrentView) => void;
  onLogout: () => void;
}

export function Navigation({ user, currentView, onViewChange, onLogout }: NavigationProps) {
  const getBusinessEmoji = (type: string) => {
    switch (type) {
      case 'tutor': return '📚';
      case 'trainer': return '💪';
      case 'shop': return '🏪';
      default: return '💼';
    }
  };

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: '🏠' },
    { id: 'bookings' as const, label: 'Sessions', icon: '📅' },
    { id: 'payments' as const, label: 'Payments', icon: '💰' },
    { id: 'reports' as const, label: 'Reports', icon: '📊' }
  ];

  return (
    <>
      {/* Top Header */}
      <div className="bg-white shadow-sm border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-3">
            <div className="flex items-center space-x-3">
              <span className="text-2xl">{getBusinessEmoji(user.business_type)}</span>
              <div>
                <h1 className="text-lg font-semibold text-gray-900">
                  {user.business_name}
                </h1>
                <Badge variant="secondary" className="text-xs">
                  {user.business_type}
                </Badge>
              </div>
            </div>
            
            <Button 
              variant="ghost" 
              size="sm"
              onClick={onLogout}
              className="text-gray-600 hover:text-gray-900"
            >
              Logout
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg z-50">
        <div className="max-w-lg mx-auto">
          <div className="flex justify-around py-2">
            {navItems.map((item) => (
              <Button
                key={item.id}
                variant="ghost"
                size="sm"
                onClick={() => onViewChange(item.id)}
                className={`flex flex-col items-center space-y-1 px-3 py-2 ${
                  currentView === item.id
                    ? 'text-indigo-600 bg-indigo-50'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                <span className="text-xs font-medium">{item.label}</span>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}