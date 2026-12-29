import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Dashboard from './pages/Dashboard.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SuperAdminDashboard from './pages/SuperAdminDashboard.jsx';
import SubscriptionExpiredScreen from './components/SubscriptionExpiredScreen.jsx';
import { getMe, getStoredToken, setStoredToken } from './services/api.js';

export default function App() {
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [checking, setChecking] = useState(() => !!getStoredToken());
  const [superView, setSuperView] = useState('subscription'); // 'subscription' | 'shop'

  const logout = useCallback(() => {
    setStoredToken('');
    setUser(null);
    setSubscription(null);
    setSuperView('subscription');
  }, []);

  const verifySession = useCallback(async () => {
    if (!getStoredToken()) {
      setChecking(false);
      return;
    }
    setChecking(true);
    try {
      const data = await getMe();
      setUser(data.user);
      setSubscription(data.subscription);
    } catch (err) {
      if (err.status === 401) {
        setStoredToken('');
        setUser(null);
        setSubscription(null);
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-100 text-navy-700">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onSuccess={({ user: nextUser, subscription: nextSub }) => {
          setUser(nextUser);
          setSubscription(nextSub);
          setSuperView('subscription');
        }}
      />
    );
  }

  if (user.role === 'super_admin' && superView === 'subscription') {
    return (
      <SuperAdminDashboard
        user={user}
        initialSubscription={subscription}
        onSubscriptionChange={setSubscription}
        onOpenShopDashboard={() => setSuperView('shop')}
        onLogout={logout}
      />
    );
  }

  if (user.role !== 'super_admin' && subscription && subscription.effective_status !== 'active') {
    return (
      <SubscriptionExpiredScreen
        subscription={subscription}
        refreshing={checking}
        onRefresh={verifySession}
        onLogout={logout}
      />
    );
  }

  return (
    <Dashboard
      user={user}
      subscription={subscription}
      onSubscriptionExpired={(sub) => sub && setSubscription(sub)}
      onUnauthorized={logout}
      onBackToSuperAdmin={user.role === 'super_admin' ? () => setSuperView('subscription') : undefined}
      onLogout={logout}
    />
  );
}
