import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { SettingsService } from './core/data/settings.service';

/** First launch → onboarding (max 3 screens, skippable). */
const onboardingGuard: CanActivateFn = async () => {
  const settings = inject(SettingsService);
  const router = inject(Router); // inject before await (injection context)
  await settings.load();
  return settings.settings().onboardingDone ? true : router.createUrlTree(['/onboarding']);
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tabs/search' },
  {
    path: 'onboarding',
    loadComponent: () => import('./features/onboarding/onboarding.page').then((m) => m.OnboardingPage),
  },
  {
    path: 'tabs',
    canActivate: [onboardingGuard],
    loadComponent: () => import('./features/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'search', loadComponent: () => import('./features/search/search.page').then((m) => m.SearchPage) },
      { path: 'watches', loadComponent: () => import('./features/watches/watches.page').then((m) => m.WatchesPage) },
      { path: 'favorites', loadComponent: () => import('./features/favorites/favorites.page').then((m) => m.FavoritesPage) },
      { path: '', pathMatch: 'full', redirectTo: 'search' },
    ],
  },
  {
    path: 'results',
    canActivate: [onboardingGuard],
    loadComponent: () => import('./features/results/results.page').then((m) => m.ResultsPage),
  },
  {
    path: 'facility',
    canActivate: [onboardingGuard],
    loadComponent: () => import('./features/facility/facility-search.page').then((m) => m.FacilitySearchPage),
  },
  {
    path: 'place/:id',
    loadComponent: () => import('./features/place-details/place-details.page').then((m) => m.PlaceDetailsPage),
  },
  { path: 'settings', loadComponent: () => import('./features/settings/settings.page').then((m) => m.SettingsPage) },
  { path: 'cer', loadComponent: () => import('./features/cer/cer-guide.page').then((m) => m.CerGuidePage) },
  { path: 'how-it-works', loadComponent: () => import('./features/how-it-works/how-it-works.page').then((m) => m.HowItWorksPage) },
  { path: '**', redirectTo: 'tabs/search' },
];
