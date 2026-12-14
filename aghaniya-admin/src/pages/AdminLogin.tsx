import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Moon, Sun } from 'lucide-react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  IconButton,
} from '@/components/ui';
import { useConfig } from '@/hooks/useConfig';
import { useTheme } from '@/hooks/useTheme';
import { signInWithGoogle, isSuperUser, isAdminUser, getDatabaseInstance } from '@/lib/firebase';
import { ref, query, orderByChild, equalTo, get } from 'firebase/database';

export function AdminLogin() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { companySettings } = useConfig();
  const { resolvedTheme, toggleTheme } = useTheme();

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      if (user && user.email) {
        const superUser = await isSuperUser(user);
        if (superUser) {
          navigate('/superadmin');
          return;
        }

        const admin = await isAdminUser(user);
        if (admin) {
          navigate('/dashboard');
          return;
        }

        const db = getDatabaseInstance();
        if (db) {
          const adminUsersRef = ref(db, 'adminUsers');
          const adminQuery = query(adminUsersRef, orderByChild('email'), equalTo(user.email));
          const adminSnapshot = await get(adminQuery);

          let validAdminFound = false;
          adminSnapshot.forEach((childSnap) => {
            const data = childSnap.val() as { status?: string };
            if (data.status === 'active') {
              validAdminFound = true;
            }
          });

          if (validAdminFound) {
            navigate('/dashboard');
            return;
          }

          const agentsRef = ref(db, 'agents');
          const agentQuery = query(agentsRef, orderByChild('email'), equalTo(user.email));
          const snapshot = await get(agentQuery);

          let foundAgent: { role?: string; status?: string } | null = null;
          snapshot.forEach((childSnap) => {
            const data = childSnap.val() as { role?: string; status?: string };
            if (data.status === 'active') {
              foundAgent = data;
            }
          });

          if (foundAgent) {
            const role = (foundAgent as { role?: string }).role;
            if (role === 'admin' || role === 'manager') {
              navigate('/dashboard');
            } else {
              navigate('/my-leads');
            }
            return;
          }
        }

        setError('Access denied. Your account is not authorized to access this panel.');
      }
    } catch (err: unknown) {
      console.error('Login error:', err);
      const message = err instanceof Error ? err.message : 'Failed to sign in. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-12">
      <div className="absolute right-4 top-4">
        <IconButton
          aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          variant="outline"
          size="sm"
          onClick={toggleTheme}
        >
          {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </IconButton>
      </div>

      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="text-center space-y-3 pb-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {companySettings.companyLogo ? (
              <img
                src={companySettings.companyLogo}
                alt={companySettings.companyName || 'Logo'}
                className="h-8 w-8 object-contain"
              />
            ) : (
              <Lock className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <CardTitle className="text-xl font-semibold">
              {companySettings.companyName || 'Aghaniya'} Admin Portal
            </CardTitle>
            <CardDescription>Sign in with your authorized Google account to continue</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <Button
            onClick={() => void handleLogin()}
            className="w-full"
            size="lg"
            loading={loading}
          >
            {!loading && (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.84z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            )}
            <span>{loading ? 'Signing in...' : 'Sign in with Google'}</span>
          </Button>

          <p className="text-center text-xs text-muted-foreground">
            Only authorized administrators, managers, and agents can access this workspace.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
