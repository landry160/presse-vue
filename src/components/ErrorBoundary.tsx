"use client";
import { Component, type ReactNode } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

/** Si une partie chargée à la demande ne se charge pas (hors ligne, par exemple), on l'explique au lieu de tout casser. */
export class ErrorBoundary extends Component<{ children: ReactNode; onReset?: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex-1 grid place-items-center p-6">
        <div className="max-w-sm text-center">
          <TriangleAlert className="w-6 h-6 mx-auto text-warn" />
          <p className="mt-3 font-medium">Cette partie n&apos;a pas pu se charger.</p>
          <p className="mt-1 text-sm text-muted-foreground">Vérifiez la connexion, puis réessayez.</p>
          <button onClick={() => { this.setState({ failed: false }); this.props.onReset?.(); }} className="btn btn-secondary mt-4">
            <RefreshCw className="w-4 h-4" />Réessayer
          </button>
        </div>
      </div>
    );
  }
}
