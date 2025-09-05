import { useState, useEffect, useCallback } from 'react';
import { AuthScreen } from '@/components/AuthScreen';
import { Dashboard } from '@/components/Dashboard';
import { BookingsPage } from '@/components/BookingsPage';
import { PaymentsPage } from '@/components/PaymentsPage';
import { ReportsPage } from '@/components/ReportsPage';
import { Navigation } from '@/components/Navigation';
import type { User } from '../../server/src/schema';

type CurrentView = 'dashboard' | 'bookings' | 'payments' | 'reports';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState<CurrentView>('dashboard');
  const [isLoading, setIsLoading] = useState(true);

  // Check if user is already logged in (from localStorage)
  useEffect(() => {
    const savedUser = localStorage.getItem('businessUser');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (error) {
        console.error('Failed to parse saved user data:', error);
        localStorage.removeItem('businessUser');
      }
    }
    setIsLoading(false);
  }, []);

  const handleLogin = useCallback((userData: User) => {
    setUser(userData);
    localStorage.setItem('businessUser', JSON.stringify(userData));
  }, []);

  const handleLogout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('businessUser');
    setCurrentView('dashboard');
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onLogin={handleLogin} />;
  }

  const renderCurrentView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard user={user} />;
      case 'bookings':
        return <BookingsPage user={user} />;
      case 'payments':
        return <PaymentsPage user={user} />;
      case 'reports':
        return <ReportsPage user={user} />;
      default:
        return <Dashboard user={user} />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <Navigation 
        user={user}
        currentView={currentView}
        onViewChange={setCurrentView}
        onLogout={handleLogout}
      />
      <main className="pb-20">
        {renderCurrentView()}
      </main>
    </div>
  );
}

export default App;