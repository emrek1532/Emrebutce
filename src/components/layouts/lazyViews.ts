import { lazy } from 'react';

// İlk açılışta yalnızca ana sayfa yüklenir; diğerleri boşta kalınca arkadan hazırlanır
const load = {
  installments: () => import('../views/InstallmentsView'),
  goals: () => import('../views/GoalsView'),
  plan: () => import('../home/PlanHome'),
  vehicles: () => import('../views/VehiclesView'),
  charts: () => import('../common/ChartsPanel'),
  guide: () => import('../views/GuideView')
};
export const InstallmentsView = lazy(() => load.installments().then((m) => ({ default: m.InstallmentsView })));
export const GoalsView = lazy(() => load.goals().then((m) => ({ default: m.GoalsView })));
export const PlanHome = lazy(() => load.plan().then((m) => ({ default: m.PlanHome })));
export const VehiclesView = lazy(() => load.vehicles().then((m) => ({ default: m.VehiclesView })));
export const ChartsPanel = lazy(() => load.charts().then((m) => ({ default: m.ChartsPanel })));
export const GuideView = lazy(() => load.guide().then((m) => ({ default: m.GuideView })));

if (typeof window !== 'undefined')
  window.addEventListener('load', () => setTimeout(() => Object.values(load).forEach((f) => f().catch(() => undefined)), 1500));
