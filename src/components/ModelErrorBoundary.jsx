import React from "react";

class ModelErrorBoundary extends React.Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("[ModelErrorBoundary] Model load failed:", error?.message || error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      const { modelPath } = this.props;
      const msg = this.state.error?.message || "";
      return (
        <div
          style={{
            width: "100%",
            height: "100%",
            minHeight: "320px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#f8fafc",
            borderRadius: "12px",
            border: "1px solid #e2e8f0",
          }}
        >
          <div
            style={{
              textAlign: "center",
              padding: "32px",
              maxWidth: "400px",
              background: "#fff",
              borderRadius: "16px",
              boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "2.5rem", marginBottom: "12px" }}>⚠️</div>
            <h3 style={{ fontSize: "1.15rem", fontWeight: "700", marginBottom: "8px", color: "#0f172a" }}>
              Model could not be loaded
            </h3>
            <p style={{ fontSize: "0.9rem", color: "#64748b", marginBottom: "4px", wordBreak: "break-all" }}>
              {modelPath || "The selected model"}
            </p>
            {msg && (
              <p style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "8px", fontFamily: "monospace" }}>
                {msg}
              </p>
            )}
            <p style={{ fontSize: "0.85rem", color: "#94a3b8", marginBottom: "20px" }}>
              Try another model from the list, or check that the file exists in public/3Dmodels or public/2Dmodels.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              style={{
                padding: "10px 20px",
                background: "linear-gradient(135deg, #000F45 0%, #001a6e 100%)",
                color: "white",
                border: "none",
                borderRadius: "8px",
                fontWeight: "600",
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
            >
              Try again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ModelErrorBoundary;
