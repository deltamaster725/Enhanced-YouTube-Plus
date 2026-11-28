import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { name: string; children: ReactNode; quiet?: boolean };

/** A failed tool unmounts completely, releasing its effects before retry. */
export class ModuleBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[Enhanced YouTube+] ${this.props.name}`, error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.quiet) return null;
    return <div className="module-error" role="alert" style={{ pointerEvents: 'auto' }}>
      <p>Инструмент «{this.props.name}» остановлен из-за ошибки.</p>
      <button onClick={() => this.setState({ failed: false })}>Попробовать снова</button>
    </div>;
  }
}
