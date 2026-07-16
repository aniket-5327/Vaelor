import { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { BACKGROUND, BORDER, TEXT, COLOR } from "../styles/colors";
import { button } from "../styles/buttons";

interface Props {
  children: ReactNode;
  screenName: string;
}

interface State {
  hasError: boolean;
}

/**
 * Screen-level error boundary. Contains a render failure to the active tab
 * instead of taking down the whole app (handled by the global ErrorBoundary).
 */
export default class ScreenErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`Vaelor Screen Crash [${this.props.screenName}]:`, {
      message: error.message,
      stack: errorInfo.componentStack,
      timestamp: new Date().toISOString()
    });
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className={`w-full h-full flex flex-col items-center justify-center p-6 ${BACKGROUND.canvas} ${TEXT.secondary} font-sans relative overflow-hidden`}>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] bg-red-500/[0.02] rounded-full blur-3xl pointer-events-none z-0" />

          <div className={`max-w-sm w-full p-6 rounded-2xl border ${BORDER.default} ${BACKGROUND.raisedBlur} backdrop-blur-md shadow-2xl relative z-10 flex flex-col items-center text-center space-y-4`}>
            <div className={`w-12 h-12 rounded-full ${COLOR.danger.tint} flex items-center justify-center border ${COLOR.danger.border} shadow-[0_0_15px_rgba(239,68,68,0.05)]`}>
              <AlertTriangle className={`w-6 h-6 ${COLOR.danger.text}`} />
            </div>

            <div className="space-y-1">
              <h2 className={`text-base font-bold tracking-tight ${TEXT.primary} font-sans`}>This section hit a snag</h2>
              <p className={`text-sm ${TEXT.tertiary} font-light leading-relaxed`}>
                Something went wrong while loading this screen. You can try again, or switch to another tab.
              </p>
            </div>

            <button
              onClick={this.handleRetry}
              className={`flex items-center justify-center gap-2 w-full ${button("primary", "md")}`}
            >
              <RotateCcw className="w-4 h-4" />
              Try Again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
