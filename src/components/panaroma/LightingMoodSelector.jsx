import React, { useState } from "react";
import {
    Sun,
    Moon,
    Sparkles,
    Sunset,
    X,
    RotateCcw,
    Sliders,
    Lamp,
    CloudSun,
} from "lucide-react";

export const LIGHTING_PRESETS = [
    {
        id: "daylight",
        name: "Natural Daylight (Original)",
        desc: "Authentic original room colors with natural daylight",
        envIntensity: 1.0,
        envColor: [1.0, 1.0, 1.0],
        roomIntensity: 1.0,
        roomColor: [1.0, 1.0, 1.0],
        exposure: 1.0,
        icon: Sun,
    },
    {
        id: "golden-sun",
        name: "Golden Afternoon",
        desc: "Warm golden sunlight streaming through bay window",
        envIntensity: 1.15,
        envColor: [1.08, 1.03, 0.95],
        roomIntensity: 1.05,
        roomColor: [1.05, 1.02, 0.96],
        exposure: 1.08,
        icon: Sunset,
    },
    {
        id: "studio-crisp",
        name: "Architectural Studio",
        desc: "Crisp modern clean daylight and high material clarity",
        envIntensity: 1.05,
        envColor: [1.01, 1.02, 1.04],
        roomIntensity: 1.10,
        roomColor: [1.02, 1.02, 1.02],
        exposure: 1.05,
        icon: Sparkles,
    },
    {
        id: "evening-ambient",
        name: "Warm Evening Interior",
        desc: "Cozy ceiling spotlights and soft warm room glow",
        envIntensity: 0.70,
        envColor: [0.96, 0.94, 1.02],
        roomIntensity: 1.20,
        roomColor: [1.10, 1.00, 0.88],
        exposure: 0.95,
        icon: Moon,
    },
];

const ENV_COLOR_OPTIONS = [
    { id: "natural", name: "Natural Daylight", color: [1.04, 1.04, 1.06], bg: "#f8fafc" },
    { id: "golden", name: "Golden Sunlight", color: [1.15, 1.06, 0.90], bg: "#fef3c7" },
    { id: "cool", name: "Cool Sky", color: [0.98, 1.02, 1.12], bg: "#e0f2fe" },
];

const ROOM_COLOR_OPTIONS = [
    { id: "warm", name: "Warm White (3000K)", color: [1.12, 1.02, 0.90], bg: "#ffedd5" },
    { id: "neutral", name: "Soft Neutral (4000K)", color: [1.06, 1.03, 0.98], bg: "#fefce8" },
    { id: "studio", name: "Studio Crisp (5000K)", color: [1.02, 1.04, 1.06], bg: "#f1f5f9" },
];

export default function LightingMoodSelector({
    isOpen,
    onClose,
    activePresetId = "daylight",
    onSelectPreset,
    envLightIntensity = 1.15,
    onChangeEnvIntensity,
    envLightColor = [1.04, 1.04, 1.06],
    onChangeEnvColor,
    roomLightIntensity = 1.10,
    onChangeRoomIntensity,
    roomLightColor = [1.06, 1.03, 0.98],
    onChangeRoomColor,
    masterExposure = 1.22,
    onChangeMasterExposure,
    onResetDefaults,
}) {
    const [activeTab, setActiveTab] = useState("presets"); // 'presets' | 'custom'

    if (!isOpen) return null;

    return (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-40 bg-white/95 backdrop-blur-md border border-slate-200 rounded-3xl p-4 shadow-2xl w-88 max-w-[92vw] animate-fadeIn max-h-[82vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-200">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
                        <Sun className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-900 text-sm">Lighting & Ambiance</h3>
                        <p className="text-[11px] text-slate-500">Environment daylight & room lighting</p>
                    </div>
                </div>
                <button
                    onClick={onClose}
                    className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 transition-colors"
                    title="Close Lighting Panel"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-3 text-xs font-semibold">
                <button
                    onClick={() => setActiveTab("presets")}
                    className={`flex-1 py-1.5 rounded-lg transition-all text-center ${activeTab === "presets"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                        }`}
                >
                    Mood Presets
                </button>
                <button
                    onClick={() => setActiveTab("custom")}
                    className={`flex-1 py-1.5 rounded-lg transition-all text-center ${activeTab === "custom"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                        }`}
                >
                    Environment & Room
                </button>
            </div>

            {activeTab === "presets" ? (
                /* Presets Grid */
                <div className="space-y-2 mb-3">
                    {LIGHTING_PRESETS.map((preset) => {
                        const Icon = preset.icon;
                        const isSelected = activePresetId === preset.id;
                        return (
                            <button
                                key={preset.id}
                                onClick={() => onSelectPreset && onSelectPreset(preset)}
                                className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between transition-all ${isSelected
                                    ? "bg-amber-50/80 border-amber-500 text-amber-950 font-semibold shadow-xs"
                                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                                    }`}
                            >
                                <div className="flex items-center gap-2.5">
                                    <div
                                        className={`p-2 rounded-xl ${isSelected
                                            ? "bg-amber-500 text-white"
                                            : "bg-slate-100 text-slate-600"
                                            }`}
                                    >
                                        <Icon className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold leading-tight">{preset.name}</p>
                                        <p className="text-[10px] text-slate-500">{preset.desc}</p>
                                    </div>
                                </div>
                                {isSelected && (
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                                )}
                            </button>
                        );
                    })}
                </div>
            ) : (
                /* Detailed Environment & Room Lighting Controls */
                <div className="space-y-4 mb-3">
                    {/* 1. Environment Lighting (Window Daylight) */}
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200">
                        <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                <CloudSun className="w-3.5 h-3.5 text-sky-500" />
                                <span>Environment Lighting (Daylight)</span>
                            </div>
                            <span className="text-[11px] font-mono font-bold text-sky-600 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">
                                {Math.round(envLightIntensity * 100)}%
                            </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mb-2">Natural sun and sky light from bay window</p>
                        <input
                            type="range"
                            min="0.40"
                            max="1.60"
                            step="0.05"
                            value={envLightIntensity}
                            onChange={(e) => onChangeEnvIntensity && onChangeEnvIntensity(parseFloat(e.target.value))}
                            className="w-full accent-sky-500 cursor-pointer h-1.5 bg-slate-200 rounded-lg mb-2.5"
                        />
                        {/* Environment Color Selector */}
                        <div className="flex items-center gap-1.5">
                            {ENV_COLOR_OPTIONS.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => onChangeEnvColor && onChangeEnvColor(opt.color)}
                                    className="flex-1 py-1 px-1.5 text-[10px] rounded-lg border border-slate-200 hover:border-slate-400 text-slate-700 transition-colors text-center truncate"
                                    style={{ backgroundColor: opt.bg }}
                                >
                                    {opt.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 2. Room Lighting (Downlights & Interior Lamps) */}
                    <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200">
                        <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                                <Lamp className="w-3.5 h-3.5 text-amber-500" />
                                <span>Room Lighting (Downlights)</span>
                            </div>
                            <span className="text-[11px] font-mono font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                {Math.round(roomLightIntensity * 100)}%
                            </span>
                        </div>
                        <p className="text-[10px] text-slate-500 mb-2">Ceiling recessed spotlights & interior ambient</p>
                        <input
                            type="range"
                            min="0.40"
                            max="1.60"
                            step="0.05"
                            value={roomLightIntensity}
                            onChange={(e) => onChangeRoomIntensity && onChangeRoomIntensity(parseFloat(e.target.value))}
                            className="w-full accent-amber-500 cursor-pointer h-1.5 bg-slate-200 rounded-lg mb-2.5"
                        />
                        {/* Room Color Selector */}
                        <div className="flex items-center gap-1.5">
                            {ROOM_COLOR_OPTIONS.map((opt) => (
                                <button
                                    key={opt.id}
                                    onClick={() => onChangeRoomColor && onChangeRoomColor(opt.color)}
                                    className="flex-1 py-1 px-1.5 text-[10px] rounded-lg border border-slate-200 hover:border-slate-400 text-slate-700 transition-colors text-center truncate"
                                    style={{ backgroundColor: opt.bg }}
                                >
                                    {opt.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Master Brightness / Exposure Slider */}
            <div className="pt-2.5 border-t border-slate-200">
                <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold text-slate-700">Master Brightness</span>
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                            {Math.round(masterExposure * 100)}%
                        </span>
                        <button
                            onClick={() => onResetDefaults && onResetDefaults()}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            title="Reset All Lighting to Natural Defaults"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
                <input
                    type="range"
                    min="0.70"
                    max="1.50"
                    step="0.02"
                    value={masterExposure}
                    onChange={(e) => onChangeMasterExposure && onChangeMasterExposure(parseFloat(e.target.value))}
                    className="w-full accent-slate-900 cursor-pointer h-1.5 bg-slate-200 rounded-lg"
                />
                <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>Soft (70%)</span>
                    <span>Natural (100%)</span>
                    <span>Bright (150%)</span>
                </div>
            </div>
        </div>
    );
}
