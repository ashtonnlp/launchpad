import { Users, X, ChevronDown } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import type { TargetAttribute } from "../lib/types";

// ─── Pre-defined Targeting Attributes ───
// Extensible: add new keys here (e.g., "device_type") to make them
// available across all forms without any other code changes.
export const TARGETING_ATTRIBUTES = [
  {
    key: "account_type",
    label: "Account Type",
    values: [
      { value: "Guardian", label: "Guardian" },
      { value: "Provider", label: "Provider" },
      { value: "Internal", label: "Internal" },
      { value: "SchoolUser", label: "School User" },
    ],
  },
  // Future: uncomment to enable device targeting
  // {
  //   key: "device_type",
  //   label: "Device Type",
  //   values: [
  //     { value: "desktop", label: "Desktop" },
  //     { value: "mobile", label: "Mobile" },
  //   ],
  // },
] as const;

export function getAttributeLabel(key: string): string {
  const attr = TARGETING_ATTRIBUTES.find((a) => a.key === key);
  return attr?.label || key;
}

export function getValueLabel(key: string, value: string): string {
  const attr = TARGETING_ATTRIBUTES.find((a) => a.key === key);
  const val = attr?.values.find((v) => v.value === value);
  return val?.label || value;
}

interface TargetingSectionProps {
  value: TargetAttribute | null;
  onChange: (attr: TargetAttribute | null) => void;
}

export function TargetingSection({ value, onChange }: TargetingSectionProps) {
  const [showAttrDropdown, setShowAttrDropdown] = useState(false);
  const [showValueDropdown, setShowValueDropdown] = useState(false);
  const attrRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (attrRef.current && !attrRef.current.contains(e.target as Node)) {
        setShowAttrDropdown(false);
      }
      if (valueRef.current && !valueRef.current.contains(e.target as Node)) {
        setShowValueDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectedAttr = value
    ? TARGETING_ATTRIBUTES.find((a) => a.key === value.key)
    : null;

  return (
    <div>
      {/* Chip display when targeting is set */}
      <AnimatePresence>
        {value && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mb-4"
          >
            <div className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-lg bg-primary/8 border border-primary/20">
              <Users className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-semibold text-primary">
                {getAttributeLabel(value.key)}{" "}
                <span className="font-normal text-primary/70">is</span>{" "}
                {getValueLabel(value.key, value.value)}
              </span>
              <button
                onClick={() => onChange(null)}
                className="p-0.5 rounded hover:bg-primary/10 transition-colors"
              >
                <X className="w-3 h-3 text-primary/60" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-2 gap-3">
        {/* Attribute key selector */}
        <div ref={attrRef} className="relative">
          <label className="block text-[11px] font-medium text-muted-foreground mb-1.5">
            User attribute
          </label>
          <button
            onClick={() => {
              setShowAttrDropdown(!showAttrDropdown);
              setShowValueDropdown(false);
            }}
            className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm bg-card border border-border rounded-xl hover:bg-accent/50 transition-colors text-left"
          >
            <div className="flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-muted-foreground" />
              <span className={value ? "text-foreground font-medium" : "text-muted-foreground"}>
                {value ? getAttributeLabel(value.key) : "None (everyone)"}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          </button>

          <AnimatePresence>
            {showAttrDropdown && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.12 }}
                className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-card border border-border rounded-xl shadow-lg overflow-hidden"
              >
                <button
                  onClick={() => {
                    onChange(null);
                    setShowAttrDropdown(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors hover:bg-accent ${
                    !value ? "bg-accent font-medium text-foreground" : "text-foreground"
                  }`}
                >
                  None (everyone)
                </button>
                {TARGETING_ATTRIBUTES.map((attr) => (
                  <button
                    key={attr.key}
                    onClick={() => {
                      // Select attribute, auto-select first value
                      onChange({ key: attr.key, value: attr.values[0].value });
                      setShowAttrDropdown(false);
                      // Auto-open value dropdown
                      setTimeout(() => setShowValueDropdown(true), 100);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors hover:bg-accent flex items-center gap-2 ${
                      value?.key === attr.key ? "bg-accent font-medium text-foreground" : "text-foreground"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 text-muted-foreground" />
                    {attr.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Attribute value selector */}
        <div ref={valueRef} className="relative">
          <label className="block text-[11px] font-medium text-muted-foreground mb-1.5">
            Value
          </label>
          <button
            onClick={() => {
              if (!value) return;
              setShowValueDropdown(!showValueDropdown);
              setShowAttrDropdown(false);
            }}
            disabled={!value}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm bg-card border border-border rounded-xl transition-colors text-left ${
              value
                ? "hover:bg-accent/50 cursor-pointer"
                : "opacity-50 cursor-not-allowed"
            }`}
          >
            <span className={value ? "text-foreground font-medium" : "text-muted-foreground"}>
              {value ? getValueLabel(value.key, value.value) : "Select attribute first"}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          </button>

          <AnimatePresence>
            {showValueDropdown && value && selectedAttr && (
              <motion.div
                initial={{ opacity: 0, y: -4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.97 }}
                transition={{ duration: 0.12 }}
                className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-card border border-border rounded-xl shadow-lg overflow-hidden"
              >
                {selectedAttr.values.map((v) => (
                  <button
                    key={v.value}
                    onClick={() => {
                      onChange({ key: value.key, value: v.value });
                      setShowValueDropdown(false);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 text-sm transition-colors hover:bg-accent ${
                      value.value === v.value ? "bg-accent font-medium text-foreground" : "text-foreground"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
