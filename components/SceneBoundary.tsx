"use client";

import { Component, type ReactNode } from "react";

/** 3D sahna xato bersa, sayt CSS fon bilan ishlashda davom etadi. */
export class SceneBoundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
