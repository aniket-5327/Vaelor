import { Component, ErrorInfo, ReactNode } from "react";
import { AlertOctagon, RotateCcw, LayoutDashboard } from "lucide-react";
import { BACKGROUND, BORDER, TEXT, COLOR } from "../styles/colors";
import { button } from "../styles/buttons";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Vaelor Crash Log:", {
      message: error.message,
      stack: errorInfo.componentStack,
      timestamp: new Date().toISOString()
    });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false });
    window.location.href = "/";
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className={`min-h-screen ${BACKGROUND.canvas} ${TEXT.secondary} flex flex-col items-center justify-center p-6 font-sans relative overflow-hidden`}>
          {/* Ambient blur blob */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-red-500/[0.02] rounded-full blur-3xl pointer-events-none z-0" />

          <div className={`max-w-md w-full p-8 rounded-2xl border ${BORDER.default} ${BACKGROUND.raisedBlur} backdrop-blur-md shadow-2xl relative z-10 flex flex-col items-center text-center space-y-6`}>
            <div className={`w-12 h-12 rounded-full ${COLOR.danger.tint} flex items-center justify-center border ${COLOR.danger.border} shadow-[0_0_15px_rgba(239,68,68,0.05)]`}>
              <AlertOctagon className={`w-6 h-6 ${COLOR.danger.text}`} />
            </div>

            <div className="space-y-2">
              <h1 className={`text-base font-bold tracking-tight ${TEXT.primary} font-sans`}>Something went wrong</h1>
              <p className={`text-sm ${TEXT.tertiary} font-light leading-relaxed`}>
                Vaelor encountered an unexpected error. Please restart the app.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
              <button
                onClick={this.handleReload}
                className={`flex items-center justify-center gap-2 w-full ${button("primary", "md")}`}
              >
                <RotateCcw className="w-4 h-4" />
                Reload App
              </button>
              <button
                onClick={this.handleGoHome}
                className={`flex items-center justify-center gap-2 w-full ${button("secondary", "md")}`}
              >
                <LayoutDashboard className="w-4 h-4" />
                Go To Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
