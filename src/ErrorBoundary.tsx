import { Component, type ReactNode } from 'react';

/** Last-resort screen: progress is autosaved locally, so a reload loses nothing already saved. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="error-screen" role="alert">
        <h1>Something went wrong.</h1>
        <p>
          CaseForge hit an unexpected error. Your saved progress is still in this browser. Reload
          the page to continue.
        </p>
        <button
          className="button-primary"
          onClick={() => {
            window.location.reload();
          }}
          type="button"
        >
          Reload CaseForge
        </button>
      </main>
    );
  }
}
