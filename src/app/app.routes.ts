import { Routes } from '@angular/router';
import { AuthComponent } from './components/auth/auth.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { GameComponent } from './components/game/game.component';
import { authGuard } from './guards/auth.guard';
import { PublicGuard } from './guards/public.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'auth',
    component: AuthComponent,
    canActivate: [PublicGuard]
  },
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard]
  },
  {
    path: 'game/:id',
    component: GameComponent,
    canActivate: [authGuard]
  },
  // Ruta para estadísticas del usuario
  {
    path: 'stats',
    loadComponent: () => import('./components/stats-modal/stats-modal.component').then(m => m.StatsModalComponent),
    canActivate: [authGuard]
  },
  // Ruta para detalles de partida (puede ser modal o página)
  {
    path: 'game/:id/details',
    component: GameComponent,
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: '/dashboard' }
];
