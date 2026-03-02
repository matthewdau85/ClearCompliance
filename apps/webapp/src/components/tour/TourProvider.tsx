// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tour Provider
 *
 * React context that manages tour state, cross-page navigation,
 * and element seeking. Renders the TourOverlay when active.
 *
 * State machine: idle → navigating → seeking → active → idle
 *
 * @module @clearcompliance/webapp
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TourOverlay } from './TourOverlay';
import { DEMO_TOUR_STEPS, PRODUCTION_TOUR_STEPS } from './tourSteps';
import { useAuth } from '@/contexts/AuthContext';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

function getStorageKey(userId?: string): string {
  return userId ? `cc_tour_completed_${userId}` : 'cc_tour_completed';
}

type TourStatus = 'idle' | 'navigating' | 'seeking' | 'active';

interface TourContextValue {
  isActive: boolean;
  currentStep: number;
  totalSteps: number;
  start: () => void;
  next: () => void;
  prev: () => void;
  skip: () => void;
}

const TourContext = createContext<TourContextValue>({
  isActive: false,
  currentStep: 0,
  totalSteps: 0,
  start: () => {},
  next: () => {},
  prev: () => {},
  skip: () => {},
});

export const useTour = () => useContext(TourContext);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const steps = DEMO_MODE ? DEMO_TOUR_STEPS : PRODUCTION_TOUR_STEPS;
  const storageKey = getStorageKey(user?.id);

  const [status, setStatus] = useState<TourStatus>('idle');
  const [stepIndex, setStepIndex] = useState(0);
  const [targetEl, setTargetEl] = useState<HTMLElement | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const seekTimeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const seekCountRef = useRef(0);

  const isActive = status !== 'idle';
  const isTransitioning = status === 'navigating' || status === 'seeking';
  const step = steps[stepIndex];

  // Seek the target element on the current page
  const seekTarget = useCallback(() => {
    if (!step) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      setTargetEl(el);
      setStatus('active');
      seekCountRef.current = 0;
    } else if (seekCountRef.current < 30) {
      seekCountRef.current++;
      seekTimeoutRef.current = setTimeout(seekTarget, 150);
    } else {
      // Element not found after ~4.5s — show tooltip without spotlight
      console.warn(`Tour: could not find [data-tour="${step.target}"] on ${step.page}`);
      setTargetEl(null);
      setStatus('active');
      seekCountRef.current = 0;
    }
  }, [step]);

  // Navigate to step's page if needed, then seek target
  const goToStep = useCallback(
    (index: number) => {
      const nextStep = steps[index];
      if (!nextStep) return;

      setStepIndex(index);
      setTargetEl(null);
      seekCountRef.current = 0;

      if (location.pathname !== nextStep.page) {
        setStatus('navigating');
        navigate(nextStep.page);
      } else {
        setStatus('seeking');
      }
    },
    [location.pathname, navigate, steps],
  );

  // When status changes to 'seeking', start looking for the target
  useEffect(() => {
    if (status === 'seeking') {
      // Small delay to let the page settle
      seekTimeoutRef.current = setTimeout(seekTarget, 100);
    }
    return () => {
      if (seekTimeoutRef.current) clearTimeout(seekTimeoutRef.current);
    };
  }, [status, seekTarget]);

  // When location changes and we're navigating, start seeking
  useEffect(() => {
    if (status === 'navigating' && step && location.pathname === step.page) {
      setStatus('seeking');
    }
  }, [location.pathname, status, step]);

  const start = useCallback(() => {
    goToStep(0);
  }, [goToStep]);

  const markComplete = useCallback(() => {
    localStorage.setItem(storageKey, 'true');
  }, [storageKey]);

  const next = useCallback(() => {
    if (isTransitioning) return; // guard against rapid clicks
    if (stepIndex < steps.length - 1) {
      goToStep(stepIndex + 1);
    } else {
      markComplete();
      setStatus('idle');
      setTargetEl(null);
    }
  }, [stepIndex, steps.length, goToStep, isTransitioning, markComplete]);

  const prev = useCallback(() => {
    if (isTransitioning) return; // guard against rapid clicks
    if (stepIndex > 0) {
      goToStep(stepIndex - 1);
    }
  }, [stepIndex, goToStep, isTransitioning]);

  const skip = useCallback(() => {
    markComplete();
    setStatus('idle');
    setTargetEl(null);
  }, [markComplete]);

  // Exit tour if user navigates away via browser back/forward
  useEffect(() => {
    if (!isActive) return;
    if (status === 'navigating') return; // we initiated this navigation
    if (step && location.pathname !== step.page && status === 'active') {
      skip();
    }
  }, [location.pathname, isActive, status, step, skip]);

  // Keyboard navigation
  useEffect(() => {
    if (!isActive) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        skip();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isActive, next, prev, skip]);

  // Auto-start on first visit (both demo and production)
  useEffect(() => {
    if (localStorage.getItem(storageKey) !== 'true') {
      const timer = setTimeout(() => start(), 1500);
      return () => clearTimeout(timer);
    }
  }, [storageKey]);

  const contextValue: TourContextValue = {
    isActive,
    currentStep: stepIndex,
    totalSteps: steps.length,
    start,
    next,
    prev,
    skip,
  };

  return (
    <TourContext.Provider value={contextValue}>
      {children}
      {isActive && step && status === 'active' && (
        <TourOverlay
          step={step}
          stepIndex={stepIndex}
          totalSteps={steps.length}
          targetEl={targetEl}
          onNext={next}
          onPrev={prev}
          onSkip={skip}
        />
      )}
    </TourContext.Provider>
  );
}
