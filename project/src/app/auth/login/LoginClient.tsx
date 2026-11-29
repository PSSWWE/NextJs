"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import Link from "next/link";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FcGoogle } from "react-icons/fc";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { Mail, Lock, Loader2 } from "lucide-react";

import { motion } from "framer-motion";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BackCloseButton } from "@/components/ui/back-close-button";

export default function LoginClient() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam) {
      if (errorParam === "org-suspended") {
        toast.error("Your organization has been suspended. Contact support.");
      } else {
        toast.error(decodeURIComponent(errorParam));
      }
    }
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.authenticated) {
          router.push("/dashboard");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form.email || !form.password) {
      toast.error("Please fill in all fields.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success("Login successful!");
        router.push("/dashboard");
      } else {
        toast.error(data.message || "Login failed.");
      }
    } catch (err) {
      console.error("Login error:", err);
      toast.error("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-16 relative bg-[#F4F5F9] dark:bg-zinc-950 transition-colors duration-500">
      <div className="absolute top-8 left-8 z-20 select-none hidden sm:block">
        <Link href="/" aria-label="Proxima Smart Solutions Home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/SaaS-Logo.png"
            alt="Proxima Smart Solutions (PSS) Logo"
            className="h-20 w-auto object-contain"
          />
        </Link>
      </div>

      <div className="absolute top-6 right-6 z-20 flex items-center gap-2.5">
        <ThemeToggle />
        <BackCloseButton />
      </div>

      <motion.div
        className="w-full max-w-[500px] relative z-10"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Card className="bg-white dark:bg-zinc-900 border border-gray-200/50 dark:border-zinc-800 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl overflow-hidden w-full">
          <CardContent className="p-8 sm:p-10 space-y-6">
            <div className="sm:hidden flex justify-center mb-2">
              <Link href="/" aria-label="Proxima Smart Solutions Home">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/SaaS-Logo.png"
                  alt="Proxima Smart Solutions (PSS) Logo"
                  className="h-20 w-auto object-contain"
                />
              </Link>
            </div>

            <h1 className="text-3xl font-extrabold text-[#1d1b26] dark:text-white text-center mb-6">
              Log in
            </h1>

            <Button
              variant="outline"
              type="button"
              onClick={() => (window.location.href = "/api/auth/google")}
              aria-label="Sign in with Google"
              className="w-full h-11 border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 rounded-xl hover:bg-slate-50 dark:hover:bg-zinc-900 flex items-center justify-center transition-all cursor-pointer"
            >
              <FcGoogle size={25} />
            </Button>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200 dark:border-zinc-800" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white dark:bg-zinc-900 px-4 text-slate-400">
                  or
                </span>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label
                  htmlFor="email"
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  Email address
                </Label>
                <div className="relative group">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="name@company.com"
                    className="pl-9 h-11 bg-white/50 dark:bg-slate-950/40 border-slate-200 dark:border-zinc-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/25 rounded-xl transition-all text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="password"
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400"
                >
                  Password
                </Label>
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="pl-9 pr-10 h-11 bg-white/50 dark:bg-slate-950/40 border-slate-200 dark:border-zinc-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/25 rounded-xl transition-all text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors focus:outline-none"
                  >
                    {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                  </button>
                </div>
              </div>

              <div className="text-left pt-1">
                <Link
                  href="/auth/reset-password"
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-11 text-sm bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold rounded-xl shadow-md shadow-indigo-500/10 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  "Log in"
                )}
              </Button>

              <div className="text-sm text-center pt-4 space-y-2">
                <p className="text-slate-500 dark:text-slate-400 font-medium">
                  Don&apos;t have an account?{" "}
                  <Link
                    href="/auth/signup"
                    className="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
                  >
                    Sign Up
                  </Link>
                </p>
              </div>
            </form>
          </CardContent>
        </Card>
      </motion.div>

      <p className="mt-8 sm:mt-0 sm:absolute sm:bottom-6 sm:left-8 text-left w-full sm:w-auto text-xs text-slate-400 dark:text-zinc-500 z-10 pr-16 sm:pr-0">
        © {new Date().getFullYear()} Proxima Smart Solutions (PSS). All rights reserved.
      </p>
    </div>
  );
}
