// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ATO Banner Component
 *
 * Educational banner highlighting ATO compliance implications for specific pages/actions.
 * Provides context-specific warnings and links to relevant ATO guidance.
 *
 * @module @clearcompliance/webapp
 */

import { AlertTriangle, Info, ExternalLink } from 'lucide-react';

export type ATOBannerVariant = 'warning' | 'info';

interface ATOBannerProps {
  variant?: ATOBannerVariant;
  title: string;
  message: string;
  atoLink?: {
    url: string;
    text: string;
  };
  className?: string;
}

export function ATOBanner({
  variant = 'info',
  title,
  message,
  atoLink,
  className = '',
}: ATOBannerProps) {
  const styles = {
    warning: {
      container: 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800',
      icon: 'text-amber-600 dark:text-amber-400',
      title: 'text-amber-900 dark:text-amber-100',
      message: 'text-amber-800 dark:text-amber-200',
      link: 'text-amber-700 dark:text-amber-300',
      Icon: AlertTriangle,
    },
    info: {
      container: 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800',
      icon: 'text-blue-600 dark:text-blue-400',
      title: 'text-blue-900 dark:text-blue-100',
      message: 'text-blue-800 dark:text-blue-200',
      link: 'text-blue-700 dark:text-blue-300',
      Icon: Info,
    },
  };

  const style = styles[variant];
  const IconComponent = style.Icon;

  return (
    <div
      className={`rounded-lg border p-4 ${style.container} ${className}`}
      role={variant === 'warning' ? 'alert' : 'status'}
    >
      <div className="flex items-start gap-3">
        <IconComponent className={`h-5 w-5 flex-shrink-0 mt-0.5 ${style.icon}`} />
        <div className="flex-1">
          <h3 className={`font-semibold mb-1 ${style.title}`}>{title}</h3>
          <p className={`text-sm ${style.message}`}>{message}</p>
          {atoLink && (
            <a
              href={atoLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 text-sm font-medium mt-2 hover:underline ${style.link}`}
            >
              {atoLink.text}
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
