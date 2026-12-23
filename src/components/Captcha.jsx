
import React, { useCallback, useEffect, useState } from "react";
import "./Captcha.css";

const RAW_BASE_URL =
    (typeof process !== "undefined" && (process.env?.REACT_APP_API_URL || process.env?.VITE_API_BASE_URL)) ||
    "http://localhost:5000";
const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, "");

const Captcha = ({
    captchaId,
    setCaptchaId,
    captchaAnswer,
    setCaptchaAnswer,
}) => {
    const [image, setImage] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const refreshCaptcha = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(
                `${API_BASE_URL}/api/v1/captcha`,
                { cache: "no-store" }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error("Failed to generate CAPTCHA");
            }

            setCaptchaId(result.data.captchaId);
            setImage(result.data.image);
            setCaptchaAnswer("");

        } catch (error) {
            console.error(error);
            setCaptchaId("");
            setImage("");
            setCaptchaAnswer("");
            setError("Unable to load CAPTCHA. Please try again.");

        } finally {
            setLoading(false);
        }
    }, [setCaptchaId, setCaptchaAnswer]);

    useEffect(() => {
        refreshCaptcha();
    }, [refreshCaptcha]);

    return (
        <div className="captcha-container">

            <label className="captcha-label">
                Security Verification
            </label>

            <div className="captcha-image-row">
                {image ? (
                    <img
                        src={image}
                        alt="CAPTCHA"
                        className="captcha-image"
                    />
                ) : (
                    <div className="captcha-placeholder">
                        {loading ? "Loading..." : "CAPTCHA unavailable"}
                    </div>
                )}

                <button
                    type="button"
                    onClick={refreshCaptcha}
                    disabled={loading}
                    className="captcha-refresh"
                >
                    ↻
                </button>
            </div>

            <input
                type="text"
                value={captchaAnswer}
                onChange={(e) =>
                    setCaptchaAnswer(e.target.value.toUpperCase())
                }
                placeholder="Enter CAPTCHA text"
                maxLength={6}
                autoComplete="off"
                disabled={!captchaId || loading}
                className="captcha-input"
            />

            {error && (
                <p className="captcha-error">{error}</p>
            )}

        </div>
    );
};

export default Captcha;
