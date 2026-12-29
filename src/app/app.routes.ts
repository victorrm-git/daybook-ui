import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { Shell } from './core/layout/shell';
import { worklogEnabledGuard } from './core/profile/worklog-enabled.guard';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage),
      },
      {
        path: 'close',
        loadComponent: () => import('./features/closing/closing.page').then((m) => m.ClosingPage),
      },
      {
        path: 'days/:date/close',
        loadComponent: () => import('./features/closing/closing.page').then((m) => m.ClosingPage),
      },
      {
        path: 'worklog',
        canActivate: [worklogEnabledGuard],
        loadComponent: () => import('./features/worklog/worklog.page').then((m) => m.WorklogPage),
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'goals',
        loadComponent: () => import('./features/goals/goals.page').then((m) => m.GoalsPage),
      },
      {
        path: 'goals/:id',
        loadComponent: () => import('./features/goals/goal-detail.page').then((m) => m.GoalDetailPage),
      },
      {
        path: 'reviews/:horizonId',
        loadComponent: () => import('./features/goals/review.page').then((m) => m.ReviewPage),
      },
      {
        path: 'projects',
        loadComponent: () => import('./features/projects/projects.page').then((m) => m.ProjectsPage),
      },
      {
        path: 'habits',
        loadComponent: () => import('./features/habits/habits.page').then((m) => m.HabitsPage),
      },
    ],
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
