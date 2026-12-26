import { Component, type ReactNode } from "react";

/** If a page crashes, show a way forward instead of a blank screen. Reset by moving to another page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("This page crashed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="flex-1 flex flex-col items-center justify-center gap-4 p-8 min-h-[60vh] text-center bg-background text-foreground">
        <h1 className="text-2xl font-extrabold">Something went wrong on this page</h1>
        <p className="text-sm">Your bag is saved. Reload to try again.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="ff-btn ff-btn-gold" onClick={() => location.reload()}>Reload page</button>
          <a href="/" className="ff-btn ff-btn-outline">Go to home</a>
        </div>
      </main>
    );
  }
}
