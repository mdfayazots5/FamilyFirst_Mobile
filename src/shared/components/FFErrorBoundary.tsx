import React from 'react';
import { logger } from '../../core/services/logger';
import FFErrorState from './FFErrorState';

interface FFErrorBoundaryProps {
  children: React.ReactNode;
}

interface FFErrorBoundaryState {
  hasError: boolean;
}

/**
 * Catches a render error in one screen so the rest of the app keeps working. Before it existed, one bad response
 * (the weekly digest, 2026-12-22) unmounted the whole React tree and left a blank cream screen.
 * Mount it with `key={pathname}` so moving to another screen starts fresh.
 */
class FFErrorBoundary extends React.Component<FFErrorBoundaryProps, FFErrorBoundaryState> {
  state: FFErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): FFErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    logger.error('Screen render failed', error, info.componentStack);
  }

  private readonly handleRetry = () => this.setState({ hasError: false });

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <FFErrorState
          title="This screen could not open"
          message="Something on this screen did not load correctly. Try again, or go back to your home screen."
          type="generic"
          showHome
          onRetry={this.handleRetry}
        />
      );
    }
    return this.props.children;
  }
}

export default FFErrorBoundary;
