import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getAuth, type User } from 'firebase/auth';
import {
  Bell,
  Briefcase,
  CheckCheck,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  User as UserIcon,
  Zap,
} from 'lucide-react';
import { onAuthChange, signOutUser } from '@/lib/firebase';
import {
  markAllNotificationsReadAsync,
  markNotificationReadAsync,
  subscribeToNotifications,
  type AppNotification,
} from '@/lib/notifications';
import { useAgent } from '@/hooks/useAgent';
import { useBrand } from '@/hooks/useBrand';
import { useConfig } from '@/hooks/useConfig';
import { useTheme } from '@/hooks/useTheme';
import { getNavigationGroups, ROUTE_TITLES } from '@/config/navigation';
import { BrandLogo } from '@/components/shared';
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Tooltip,
} from '@/components/ui';
import { cn } from '@/lib/utils';

const SIDEBAR_STORAGE_KEY = 'aghaniya_admin_sidebar_collapsed';

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [authUser, setAuthUser] = useState<User | null>(() => getAuth()?.currentUser ?? null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });

  const { currentAgent, isSuperAdmin, accessibleModules } = useAgent();
  const { activeBrand } = useBrand();
  const { companySettings } = useConfig();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [notificationsState, setNotificationsState] = useState<{
    recipientId: string;
    items: AppNotification[];
  }>({ recipientId: '', items: [] });

  useEffect(() => {
    if (!currentAgent?.id) return;
    const recipientId = currentAgent.id;
    const unsubscribe = subscribeToNotifications(recipientId, (items) => {
      setNotificationsState({ recipientId, items });
    });
    return () => unsubscribe();
  }, [currentAgent?.id]);

  const notifications = useMemo(
    () =>
      currentAgent?.id && notificationsState.recipientId === currentAgent.id
        ? notificationsState.items
        : [],
    [currentAgent, notificationsState]
  );

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const handleOpenNotification = async (notif: AppNotification) => {
    if (currentAgent?.id && !notif.read) {
      await markNotificationReadAsync(currentAgent.id, notif.id);
    }
    if (currentAgent?.role === 'agent') {
      navigate(`/my-leads?leadId=${encodeURIComponent(notif.leadId)}&tab=comments`);
      return;
    }
    const leadsRoute = accessibleModules.includes('leads_website')
      ? '/leads/website'
      : accessibleModules.includes('leads_manual')
        ? '/leads/manual'
        : '/dashboard';
    navigate(`${leadsRoute}?leadId=${encodeURIComponent(notif.leadId)}&tab=comments`);
  };

  const handleMarkAllRead = async () => {
    if (!currentAgent?.id) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    await markAllNotificationsReadAsync(currentAgent.id, unreadIds);
  };

  const effectiveBrandName = isSuperAdmin
    ? companySettings.companyName || 'Aghaniya'
    : activeBrand?.name || currentAgent?.brandName || companySettings.companyName || 'Aghaniya';
  const effectiveBrandLogo = isSuperAdmin
    ? companySettings.companyLogo
    : activeBrand?.logoUrl || companySettings.companyLogo;
  const effectiveLogoFallback = isSuperAdmin || !activeBrand ? '/Brand_Logo.png' : undefined;
  const effectiveBrandSubtitle = isSuperAdmin
    ? 'SuperAdmin Portal'
    : activeBrand
      ? `${activeBrand.code} Portal`
      : 'Admin Portal';
  const effectiveBrandWebsite = isSuperAdmin
    ? companySettings.website || '#'
    : activeBrand?.websiteUrl || companySettings.website || '#';

  useEffect(() => {
    const unsubscribe = onAuthChange((currentUser) => {
      setAuthUser(currentUser);
      if (!currentUser) {
        navigate('/login');
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const toggleSidebarCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  };

  const navGroups = useMemo(
    () =>
      getNavigationGroups({
        isSuperAdmin,
        currentAgent,
        accessibleModules,
      }),
    [isSuperAdmin, currentAgent, accessibleModules]
  );

  const routeInfo =
    ROUTE_TITLES[location.pathname] ??
    (location.pathname.startsWith('/performance-dashboard/')
      ? { title: 'Agent Performance Detail', group: 'Analytics' }
      : { title: 'Admin Portal' });

  const displayName = currentAgent?.name || authUser?.displayName || (isSuperAdmin ? 'SuperAdmin' : 'Admin');
  const displayEmail = currentAgent?.email || authUser?.email || '';
  const displayRole = isSuperAdmin ? 'SuperAdmin' : currentAgent?.role || 'Administrator';
  const initials = (displayName || displayEmail || 'AD').slice(0, 2).toUpperCase();

  const handleLogout = async () => {
    await signOutUser();
    navigate('/login');
  };

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCollapsed && (
              <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
            )}
            <nav aria-label={group.label} className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  location.pathname === item.path ||
                  (item.path === '/performance-dashboard' &&
                    location.pathname.startsWith('/performance-dashboard/'));
                const linkEl = (
                  <Link
                    key={item.id}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'group flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active
                        ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                        : 'text-sidebar-foreground/80 hover:bg-accent hover:text-foreground',
                      isCollapsed && 'justify-center px-2'
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors',
                        active ? 'text-sidebar-accent-foreground' : 'text-muted-foreground group-hover:text-foreground'
                      )}
                      aria-hidden="true"
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );

                if (isCollapsed) {
                  return (
                    <Tooltip key={item.id} content={item.label} side="right">
                      {linkEl}
                    </Tooltip>
                  );
                }

                return linkEl;
              })}
            </nav>
          </div>
        ))}
      </div>

      <div className="border-t border-sidebar-border p-3 space-y-2">
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-md px-2 py-1.5',
            isCollapsed && 'justify-center px-0'
          )}
        >
          <Avatar size="sm">
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">{displayName}</p>
              <p className="truncate text-[11px] capitalize text-muted-foreground">{displayRole}</p>
            </div>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void handleLogout()}
          className={cn(
            'w-full text-destructive hover:bg-destructive/10 hover:text-destructive',
            isCollapsed ? 'justify-center px-2' : 'justify-start'
          )}
          aria-label="Logout"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Logout</span>}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden lg:flex lg:flex-col lg:shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 sticky top-0 h-screen',
          collapsed ? 'w-[4.5rem]' : 'w-64'
        )}
      >
        {/* Brand Header inside Sidebar */}
        <div className="flex h-[3.75rem] items-center justify-between border-b border-sidebar-border px-3">
          <a
            href={effectiveBrandWebsite}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'flex items-center gap-2.5 min-w-0 hover:opacity-85 transition-opacity',
              collapsed && 'mx-auto'
            )}
          >
            <BrandLogo
              src={effectiveBrandLogo}
              fallbackSrc={effectiveLogoFallback}
              name={effectiveBrandName}
              size="md"
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-foreground">
                  {effectiveBrandName}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {effectiveBrandSubtitle}
                </p>
              </div>
            )}
          </a>

          {!collapsed && (
            <IconButton
              aria-label="Collapse sidebar"
              size="sm"
              onClick={toggleSidebarCollapsed}
              className="text-muted-foreground"
            >
              <PanelLeftClose className="h-4 w-4" />
            </IconButton>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-sidebar-border py-2">
            <IconButton
              aria-label="Expand sidebar"
              size="sm"
              onClick={toggleSidebarCollapsed}
              className="text-muted-foreground"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </IconButton>
          </div>
        )}

        <div className="flex-1 overflow-hidden">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <Drawer open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DrawerContent side="left" className="p-0 bg-sidebar text-sidebar-foreground">
          <DrawerHeader className="px-4 py-3.5">
            <DrawerTitle className="flex items-center gap-2.5 text-base">
              <BrandLogo
                src={effectiveBrandLogo}
                fallbackSrc={effectiveLogoFallback}
                name={effectiveBrandName}
                size="sm"
              />
              <span className="truncate">{effectiveBrandName}</span>
            </DrawerTitle>
          </DrawerHeader>
          <div className="flex-1 overflow-hidden">{renderNavContent(false)}</div>
        </DrawerContent>
      </Drawer>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-[3.75rem] items-center justify-between gap-4 border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <IconButton
              aria-label="Open navigation menu"
              variant="outline"
              size="sm"
              className="lg:hidden shrink-0"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </IconButton>

            <div className="flex items-center gap-2 min-w-0 text-sm">
              {routeInfo.group && (
                <>
                  <span className="hidden sm:inline text-muted-foreground">{routeInfo.group}</span>
                  <span className="hidden sm:inline text-muted-foreground/60">/</span>
                </>
              )}
              <span className="truncate font-medium text-foreground">{routeInfo.title}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isSuperAdmin && (activeBrand || currentAgent?.brandName) && (
              <Badge variant="info" className="hidden sm:inline-flex font-medium">
                {activeBrand?.name || currentAgent?.brandName}
              </Badge>
            )}

            <Badge variant="outline" className="hidden md:inline-flex capitalize font-normal">
              {displayRole}
            </Badge>

            <Tooltip content={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} side="bottom">
              <IconButton
                aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                variant="outline"
                size="sm"
                onClick={toggleTheme}
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </IconButton>
            </Tooltip>

            {currentAgent?.id && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Notifications"
                    className="relative h-8 w-8 px-0"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
                        {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                      </span>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80 sm:w-96 p-0">
                  <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Notifications</p>
                      <p className="text-[11px] text-muted-foreground">
                        {unreadNotificationsCount > 0
                          ? `${unreadNotificationsCount} unread update${unreadNotificationsCount === 1 ? '' : 's'}`
                          : 'All caught up'}
                      </p>
                    </div>
                    {unreadNotificationsCount > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => void handleMarkAllRead()}
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </Button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-border">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                        No notifications yet. Follow-up requests and comments from your manager or admin will appear here.
                      </div>
                    ) : (
                      notifications.slice(0, 20).map((notif) => (
                        <button
                          key={notif.id}
                          type="button"
                          onClick={() => void handleOpenNotification(notif)}
                          className={cn(
                            'flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-accent/70',
                            !notif.read && 'bg-primary/5'
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                              notif.read ? 'bg-transparent' : 'bg-primary'
                            )}
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-foreground truncate">
                                {notif.title}
                              </p>
                              <Badge
                                variant={
                                  notif.commentType === 'follow_up'
                                    ? 'warning'
                                    : notif.commentType === 'update_details'
                                      ? 'info'
                                      : 'neutral'
                                }
                                className="shrink-0 text-[10px]"
                              >
                                {notif.commentType === 'follow_up'
                                  ? 'Follow-Up'
                                  : notif.commentType === 'update_details'
                                    ? 'Update'
                                    : 'Comment'}
                              </Badge>
                            </div>
                            <p className="text-xs text-foreground/90 line-clamp-2">{notif.message}</p>
                            <p className="text-[11px] text-muted-foreground">
                              From {notif.senderName} ({notif.senderRole}) •{' '}
                              {new Date(notif.createdAt).toLocaleString()}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2 pl-1.5 pr-2">
                  <Avatar size="sm">
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline max-w-[10rem] truncate text-sm font-medium">
                    {displayName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground truncate">{displayName}</p>
                    {displayEmail && (
                      <p className="text-xs font-normal text-muted-foreground truncate">{displayEmail}</p>
                    )}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                  <Briefcase className="h-4 w-4 text-muted-foreground" />
                  Dashboard
                </DropdownMenuItem>
                {(accessibleModules.includes('user_profile') || accessibleModules.includes('*')) && (
                  <DropdownMenuItem onClick={() => navigate('/user-profile')}>
                    <UserIcon className="h-4 w-4 text-muted-foreground" />
                    User Profile
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void handleLogout()}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-border bg-card/50 px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
            <p>&copy; {new Date().getFullYear()} {companySettings.companyName || 'Aghaniya'}. Managed by H-Tech Solutions.</p>
            <a
              href="https://htechdigital.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-foreground/80 hover:bg-accent transition-colors"
            >
              <Zap className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              Powered by H-Tech Digital
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
};
