"use client";

import React, { useEffect, useState, useRef } from "react";
import { Loader2, ShieldCheck, RefreshCw, ArrowRight, AlertCircle } from "lucide-react";
import { normalizeMsg91WidgetIdentifier } from "@/lib/phone";

export interface MSG91VerificationPayload {
  accessToken: string;
  reqId?: string;
}

interface MSG91OTPWidgetProps {
  phone: string; // Phone number (any Indian format e.g. +91XXXXXXXXXX, 91XXXXXXXXXX, XXXXXXXXXX)
  onSuccess: (payload: MSG91VerificationPayload) => void;
  onError: (errorMsg: string) => void;
}

export function MSG91OTPWidget({ phone, onSuccess, onError }: MSG91OTPWidgetProps) {
  const [loading, setLoading] = useState(true);
  const [resendTimer, setResendTimer] = useState(38);
  const [resendAttempts, setResendAttempts] = useState(2);
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [verifying, setVerifying] = useState(false);
  const [msgSent, setMsgSent] = useState(false);
  // Set once MSG91 accepts the code: the parent is now signing the user in, so the button stays
  // locked (a second tap would make MSG91 answer "otp already verified").
  const [verified, setVerified] = useState(false);
  const verifiedRef = useRef(false);

  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const widgetId = process.env.NEXT_PUBLIC_MSG91_WIDGET_ID || "36686b683157313235353939";
  const tokenAuth = process.env.NEXT_PUBLIC_MSG91_TOKEN_AUTH || "";

  // Refs for tracking initialization, dispatch, and reqId
  const reqIdRef = useRef<string | null>(null);
  const sdkInitializedRef = useRef(false);
  const otpDispatchedRef = useRef(false);

  // 38-second resend cooldown timer
  useEffect(() => {
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Auto-focus first box when widget loads
  useEffect(() => {
    if (!loading) {
      setTimeout(() => {
        inputRefs[0].current?.focus();
      }, 100);
    }
  }, [loading]);

  useEffect(() => {
    if (sdkInitializedRef.current) return;
    sdkInitializedRef.current = true;

    // MANDATORY MSG91 WIDGET FORMAT: 12 digits starting with country code 91 (e.g. 917849834639)
    const cleanPhone = normalizeMsg91WidgetIdentifier(phone) || phone.replace(/\D/g, "");
    const maskedIdentifier = cleanPhone.length >= 10 ? `91******${cleanPhone.slice(-4)}` : "INVALID";

    console.log(`[MSG91 WIDGET] Identifier: ${maskedIdentifier}, Widget ID: ${widgetId}`);

    const configuration = {
      widgetId,
      tokenAuth,
      // No `identifier` here: MSG91's script auto-sends an OTP when one is configured, and we
      // already call window.sendOtp() below — passing both sent two OTPs per attempt, so the
      // code the customer typed often didn't match the latest request and attempts ran out.
      exposeMethods: "true",
      success: (data: any) => {
        console.log("MSG91 widget initialized");
        const reqId = data?.reqId || data?.req_id || data?.requestId;
        if (reqId) reqIdRef.current = reqId;
      },
      failure: (error: any) => {
        console.error("MSG91 widget initialization failed");
        onError(typeof error === "string" ? error : error?.message || "MSG91 OTP Verification failed.");
      },
    };

    const loadOtpScript = (urls: string[]) => {
      // Script already on the page (a previous widget instance): initialise directly instead of
      // injecting a second copy, which would register duplicate MSG91 handlers.
      if (typeof (window as any).initSendOTP === "function") {
        const initExisting = () => {
          setLoading(false);
          (window as any).initSendOTP(configuration);
          if (!otpDispatchedRef.current) {
            otpDispatchedRef.current = true;
            (window as any).sendOtp?.(
              cleanPhone,
              (res: any) => {
                setMsgSent(true);
                const reqId = res?.reqId || res?.req_id || res?.requestId || res?.message || (typeof res === "string" ? res : null);
                if (reqId) reqIdRef.current = reqId;
              },
              (err: any) => onError(err?.message || "Failed to dispatch SMS OTP. Please try again.")
            );
          }
        };
        initExisting();
        return;
      }
      let i = 0;
      function attempt() {
        if (i >= urls.length) {
          setLoading(false);
          console.error("Failed to load MSG91 OTP script");
          return;
        }

        const script = document.createElement("script");
        script.src = urls[i];
        script.async = true;
        script.onload = () => {
          setLoading(false);
          console.log("MSG91 Web SDK Loaded");

          // Initialize Web SDK
          if (typeof (window as any).initSendOTP === "function") {
            (window as any).initSendOTP(configuration);
          }

          // Trigger sendOtp exactly ONCE for this session
          if (!otpDispatchedRef.current) {
            otpDispatchedRef.current = true;
            if (typeof (window as any).sendOtp === "function") {
              console.log("Dispatching MSG91 OTP to phone");
              (window as any).sendOtp(
                cleanPhone,
                (res: any) => {
                  setMsgSent(true);
                  console.log("MSG91 OTP dispatched successfully");
                  const reqId = res?.reqId || res?.req_id || res?.requestId || res?.message || (typeof res === "string" ? res : null);
                  if (reqId) {
                    reqIdRef.current = reqId;
                  }
                },
                (err: any) => {
                  console.error("MSG91 OTP dispatch failed");
                  onError(err?.message || "Failed to dispatch SMS OTP. Please try again.");
                }
              );
            } else {
              setMsgSent(true);
            }
          }
        };
        script.onerror = () => {
          i++;
          attempt();
        };
        document.head.appendChild(script);
      }
      attempt();
    };

    loadOtpScript([
      "https://verify.msg91.com/otp-provider.js",
      "https://verify.phone91.com/otp-provider.js",
    ]);
  }, [phone, widgetId, tokenAuth, onSuccess, onError]);

  // Handle Individual Box Input with Auto-Advance
  const handleDigitChange = (index: number, value: string) => {
    const numericVal = value.replace(/\D/g, "");
    const newDigits = [...otpDigits];

    if (numericVal.length > 0) {
      newDigits[index] = numericVal[numericVal.length - 1];
      setOtpDigits(newDigits);

      // Auto-advance focus
      if (index < 5) {
        inputRefs[index + 1].current?.focus();
      }
    } else {
      newDigits[index] = "";
      setOtpDigits(newDigits);
    }
  };

  // Handle Backspace Navigation
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  // Handle Paste Event across all 6 boxes
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pastedData) return;

    const newDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < pastedData.length; i++) {
      newDigits[i] = pastedData[i];
    }
    setOtpDigits(newDigits);

    const nextFocusIndex = Math.min(pastedData.length, 5);
    inputRefs[nextFocusIndex].current?.focus();
  };

  const handleManualVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying || verifiedRef.current) return;
    const cleanCode = otpDigits.join("");

    if (cleanCode.length !== 6) {
      onError("Please enter the complete 6-digit OTP code.");
      return;
    }

    setVerifying(true);

    // Invoke MSG91 verifyOtp using positional arguments:
    // window.verifyOtp(otp, successCallback, failureCallback, reqId)
    if (typeof (window as any).verifyOtp === "function") {
      try {
        console.log("Executing MSG91 OTP verification...");
        (window as any).verifyOtp(
          cleanCode,
          (data: any) => {
            console.log("MSG91 OTP verification succeeded");
            const accessToken =
              typeof data === "string"
                ? data
                : data?.message || data?.token || data?.["access-token"] || data?.response;
            const resReqId = data?.reqId || data?.req_id || reqIdRef.current || undefined;

            if (accessToken) {
              verifiedRef.current = true;
              setVerified(true);
              onSuccess({ accessToken, reqId: resReqId });
            } else {
              setVerifying(false);
              onError("MSG91 access token missing in verification response.");
            }
          },
          (err: any) => {
            setVerifying(false);
            console.error("MSG91 OTP verification failed");
            const rawMsg = (err?.message || "").toLowerCase();
            // Already accepted (e.g. a duplicate tap): sign-in is in progress, not an error.
            if (rawMsg.includes("already verif")) return;
            if (rawMsg.includes("invalid") || rawMsg.includes("7053")) {
              onError("That code doesn't match. Please check the SMS and try again.");
            } else if (rawMsg.includes("expire")) {
              onError("Your code has expired. Please request a new one.");
            } else {
              onError(err?.message || "That code doesn't match. Please check the SMS and try again.");
            }
          },
          reqIdRef.current
        );
        return;
      } catch (err) {
        setVerifying(false);
        console.error("MSG91 verifyOtp invocation exception");
      }
    }

    setVerifying(false);
    onError("MSG91 verifyOtp method unavailable. Please complete verification.");
  };

  const handleResend = () => {
    if (resendTimer > 0 || resendAttempts <= 0) return;
    setResendAttempts((prev) => prev - 1);
    verifiedRef.current = false;
    setVerified(false);
    setVerifying(false);
    setResendTimer(38);
    setOtpDigits(["", "", "", "", "", ""]);
    inputRefs[0].current?.focus();

    if (typeof (window as any).retryOtp === "function") {
      try {
        console.log("Resending MSG91 OTP...");
        // MSG91 requires a channel when methods are exposed: "11" = SMS ("12" WhatsApp, "4" voice).
        (window as any).retryOtp(
          "11",
          (res: any) => {
            setMsgSent(true);
            console.log("MSG91 OTP resend succeeded");
            const newReqId = res?.reqId || res?.req_id || res?.requestId;
            if (newReqId) {
              reqIdRef.current = newReqId;
            }
          },
          (err: any) => {
            console.error("MSG91 OTP resend failed");
            onError(err?.message || "Failed to resend OTP.");
          },
          reqIdRef.current
        );
      } catch (e) {
        console.warn("MSG91 retryOtp exception");
      }
    }
  };

  const fullCodeLength = otpDigits.join("").length;

  return (
    <div className="space-y-6 text-[#F7F7F5]">
      <div id="msg91-otp-container" className="w-full"></div>

      {loading ? (
        <div className="p-8 text-center text-xs text-[#9A9DA5]">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#F7F7F5]" /> Initializing MSG91 OTP Gateway...
        </div>
      ) : (
        <form onSubmit={handleManualVerifySubmit} className="space-y-6">
          {/* Segmented 6 OTP Digit Boxes */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#9A9DA5] block text-center">
              ENTER 6-DIGIT VERIFICATION CODE
            </label>

            <div className="flex justify-between items-center gap-2 sm:gap-2.5">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={inputRefs[idx]}
                  type="text"
                  required
                  maxLength={1}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  onPaste={handlePaste}
                  className="w-11 h-13 sm:w-13 sm:h-14 bg-[#17191F] border border-white/[0.08] font-mono text-center text-xl font-bold text-[#F7F7F5] focus:border-[#F5C518]/60 focus:bg-[#111318] focus:outline-none transition-all rounded-none"
                />
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={verifying || verified || fullCodeLength !== 6}
            className="w-full py-4 bg-[#F5C518] text-[#08090B] font-semibold text-xs uppercase tracking-widest hover:bg-[#FFD43B] disabled:opacity-40 transition-colors flex items-center justify-center space-x-2 rounded-[6px]"
          >
            {verifying || verified ? (
              <div className="flex items-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{verified ? "VERIFIED · SIGNING YOU IN..." : "VERIFYING..."}</span>
              </div>
            ) : (
              <>
                <span>VERIFY MOBILE</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </button>
        </form>
      )}

      {/* Resend Controls & Timer */}
      <div className="flex justify-between items-center text-xs text-[#9A9DA5] pt-4 border-t border-white/[0.08]">
        <span>Didn't receive the code?</span>
        {resendTimer > 0 ? (
          <span className="font-mono text-[#9A9DA5]">
            Resend available in <strong className="text-[#F7F7F5]">{resendTimer}s</strong>
          </span>
        ) : (
          <button
            type="button"
            onClick={handleResend}
            disabled={resendAttempts <= 0}
            className="font-semibold text-[#F7F7F5] hover:underline disabled:opacity-40 uppercase tracking-wider text-[11px] flex items-center space-x-1"
          >
            <RefreshCw className="w-3 h-3 mr-1" />
            <span>RESEND SMS</span>
          </button>
        )}
      </div>
    </div>
  );
}
