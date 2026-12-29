import React from "react";
import { RotateCcw } from "lucide-react";
import { WangiLogo } from "./WangiLogo";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = "Terjadi kendala saat memuat WangI Web.";
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed?.error) {
        message = `Kendala sinkronisasi cloud (${parsed.operationType || "akses"}): ${parsed.error}`;
      }
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error("App ErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[var(--w-bg)] p-6 text-[var(--w-text)]">
          <div className="w-full max-w-sm rounded-[24px] border border-[var(--w-border)] bg-[var(--w-surface)] p-6 text-center shadow-xl">
            <div className="mb-3 flex justify-center">
              <WangiLogo className="h-10 w-auto" />
            </div>
            <h1 className="text-base font-medium text-[var(--w-text)]">
              Ada kendala sementara
            </h1>
            <p className="mt-2 break-words text-xs leading-relaxed text-[var(--w-muted)]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--w-mint-btn)] py-2.5 text-sm font-medium text-[var(--w-mint-btn-text)]"
            >
              <RotateCcw className="h-4 w-4" />
              Muat ulang WangI
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
