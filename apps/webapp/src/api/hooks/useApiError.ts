// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * API Error Handling Hook
 *
 * Provides standardized error handling for API calls with toast notifications.
 *
 * @module @clearcompliance/webapp
 */

import { useCallback } from 'react';
import { useToast } from '@/components/shared/Toast';
import { ApiError } from '../client';

interface ErrorMessages {
  400?: string;
  401?: string;
  403?: string;
  404?: string;
  422?: string;
  429?: string;
  500?: string;
  default?: string;
}

const DEFAULT_ERROR_MESSAGES: ErrorMessages = {
  400: 'Invalid request. Please check your input.',
  401: 'You are not authenticated. Please log in.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource was not found.',
  422: 'Unable to process the request. Please check requirements.',
  429: 'Too many requests. Please try again later.',
  500: 'A server error occurred. Please try again later.',
  default: 'An unexpected error occurred. Please try again.',
};

export function useApiError(customMessages: ErrorMessages = {}) {
  const { addToast } = useToast();

  const messages = { ...DEFAULT_ERROR_MESSAGES, ...customMessages };

  const handleError = useCallback(
    (error: unknown, context?: string) => {
      let title = 'Error';
      let message = messages.default || 'An unexpected error occurred.';

      if (error instanceof ApiError) {
        const statusCode = error.statusCode as keyof ErrorMessages;
        message = messages[statusCode] || error.message || messages.default || '';

        // Add context to title if provided
        if (context) {
          title = `${context} Failed`;
        } else {
          // Generate title from status code
          switch (statusCode) {
            case 400:
              title = 'Invalid Request';
              break;
            case 401:
              title = 'Authentication Required';
              break;
            case 403:
              title = 'Access Denied';
              break;
            case 404:
              title = 'Not Found';
              break;
            case 422:
              title = 'Validation Error';
              break;
            case 429:
              title = 'Rate Limited';
              break;
            case 500:
              title = 'Server Error';
              break;
          }
        }

        // Include details if available
        if (error.details) {
          const details =
            typeof error.details === 'string' ? error.details : JSON.stringify(error.details);
          message = `${message}\n\nDetails: ${details}`;
        }
      } else if (error instanceof Error) {
        message = error.message;
        if (context) {
          title = `${context} Failed`;
        }
      }

      addToast({
        type: 'error',
        title,
        message,
      });

      // Log error for debugging
      console.error(`[API Error] ${title}:`, error);
    },
    [addToast, messages],
  );

  const handleSuccess = useCallback(
    (message: string, title = 'Success') => {
      addToast({
        type: 'success',
        title,
        message,
      });
    },
    [addToast],
  );

  const handleWarning = useCallback(
    (message: string, title = 'Warning') => {
      addToast({
        type: 'warning',
        title,
        message,
      });
    },
    [addToast],
  );

  return {
    handleError,
    handleSuccess,
    handleWarning,
  };
}
