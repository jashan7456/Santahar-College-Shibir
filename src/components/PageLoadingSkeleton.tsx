import React from 'react';
import { Loader2, RefreshCw } from 'lucide-react';

interface PageLoadingSkeletonProps {
  hasError?: boolean;
  onRetry?: () => void;
}

export const PageLoadingSkeleton: React.FC<PageLoadingSkeletonProps> = ({
  hasError = false,
  onRetry,
}) => {
  if (hasError) {
    return (
      <div className="min-h-screen bg-[#faf7f0] flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md w-full bg-white border border-[#dcd4c0] border-t-4 border-t-[#12432f] rounded-sm p-8 shadow-sm space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-[#dcd4c0] flex items-center justify-center">
            <img
              src="/images/shibir.svg"
              alt=""
              className="w-9 h-9 object-contain"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
          <h2 className="text-lg font-bold text-[#12432f]">
            তথ্য লোড করা সম্ভব হয়নি
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            ইন্টারনেট সংযোগ পরীক্ষা করে অনুগ্রহ করে পুনরায় চেষ্টা করুন।
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#12432f] hover:bg-[#19563d] text-white text-sm font-bold rounded-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>আবার চেষ্টা করুন</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col bg-[#faf7f0] text-[#242a26]"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      {/* Header Skeleton */}
      <header className="bg-white border-b-2 border-[#c89b3c] shadow-2xs">
        <div className="max-w-[1180px] mx-auto px-3 sm:px-5 py-3 sm:py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 sm:w-[58px] sm:h-[58px] rounded-full bg-[#e6dfd0] animate-pulse flex-none" />
            <div className="space-y-2">
              <div className="h-5 sm:h-6 w-48 sm:w-64 rounded bg-[#e6dfd0] animate-pulse" />
              <div className="h-3.5 sm:h-4 w-36 sm:w-48 rounded bg-[#eee8da] animate-pulse" />
            </div>
          </div>
          <div className="hidden md:block h-9 w-40 rounded bg-[#eee8da] animate-pulse" />
        </div>

        {/* Nav Bar Skeleton */}
        <div className="bg-[#12432f] hidden md:block">
          <div className="max-w-[1180px] mx-auto px-5 py-3 flex items-center gap-6">
            {Array.from({ length: 7 }).map((_, i) => (
              <div
                key={i}
                className="h-3.5 rounded bg-white/15 animate-pulse"
                style={{ width: `${64 + (i % 3) * 18}px` }}
              />
            ))}
          </div>
        </div>
      </header>

      {/* Main Content Skeleton */}
      <main className="flex-grow">
        {/* Hero Cover Banner Skeleton (Exact 820x312 aspect ratio to prevent CLS) */}
        <section className="bg-[#f1ece0]/60 border-b border-[#dcd4c0]">
          <div className="max-w-[1180px] mx-auto sm:px-5 sm:py-4">
            <div className="relative w-full aspect-[820/312] bg-[#0c2a1f]/90 sm:rounded-sm sm:border sm:border-[#dcd4c0] overflow-hidden flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent animate-pulse" />
              <div className="relative z-10 flex flex-col items-center gap-2.5 px-4 text-center">
                <Loader2 className="w-7 h-7 sm:w-8 sm:h-8 text-[#c89b3c] animate-spin" />
                <span className="text-xs sm:text-sm font-medium text-emerald-100/90 tracking-wide">
                  তথ্য লোড হচ্ছে...
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Notice Board Skeleton */}
        <section className="py-7">
          <div className="max-w-[1180px] mx-auto px-3 sm:px-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-6 w-40 rounded bg-[#e6dfd0] animate-pulse" />
                <div className="h-3.5 w-60 rounded bg-[#eee8da] animate-pulse" />
              </div>
              <div className="h-8 w-24 rounded bg-[#e6dfd0] animate-pulse" />
            </div>

            <div className="bg-white border border-[#dcd4c0] rounded-xs overflow-hidden shadow-xs">
              <div className="bg-[#0e2a20] px-5 py-3.5 flex items-center gap-6">
                <div className="h-3.5 w-20 rounded bg-white/20 animate-pulse" />
                <div className="h-3.5 w-24 rounded bg-white/20 animate-pulse" />
                <div className="h-3.5 w-48 rounded bg-white/20 animate-pulse flex-1 max-w-xs" />
              </div>
              <div className="divide-y divide-[#ece6d8]">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="h-7 w-28 rounded bg-[#f1ece0] animate-pulse flex-none hidden sm:block" />
                      <div className="h-6 w-20 rounded bg-[#e5efe8] animate-pulse flex-none" />
                      <div className="h-4 rounded bg-[#ece6d8] animate-pulse flex-1 max-w-md" />
                    </div>
                    <div className="h-7 w-16 rounded bg-[#f1ece0] animate-pulse flex-none" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Links Skeleton */}
        <section className="pb-8">
          <div className="max-w-[1180px] mx-auto px-3 sm:px-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white border border-[#dcd4c0] border-l-4 border-l-[#c89b3c]/60 p-4 rounded-xs flex items-center gap-3.5"
                >
                  <div className="w-11 h-11 rounded-full bg-[#ece6d8] animate-pulse flex-none" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-28 rounded bg-[#e6dfd0] animate-pulse" />
                    <div className="h-3 w-20 rounded bg-[#f1ece0] animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* About Skeleton */}
        <section className="pb-10">
          <div className="max-w-[1180px] mx-auto px-3 sm:px-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white border border-[#dcd4c0] rounded-sm p-6 space-y-4">
                <div className="w-24 h-24 rounded-full bg-[#ece6d8] animate-pulse mx-auto" />
                <div className="h-5 w-44 rounded bg-[#e6dfd0] animate-pulse mx-auto" />
                <div className="h-3.5 w-36 rounded bg-[#f1ece0] animate-pulse mx-auto" />
                <div className="h-24 w-full rounded bg-[#f6f3eb] animate-pulse" />
              </div>
              <div className="lg:col-span-8 bg-white border border-[#dcd4c0] rounded-sm p-6 sm:p-8 space-y-4">
                <div className="h-6 w-56 rounded bg-[#e6dfd0] animate-pulse" />
                <div className="space-y-2.5">
                  <div className="h-4 w-full rounded bg-[#f1ece0] animate-pulse" />
                  <div className="h-4 w-11/12 rounded bg-[#f1ece0] animate-pulse" />
                  <div className="h-4 w-4/5 rounded bg-[#f1ece0] animate-pulse" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-24 rounded bg-[#f6f3eb] animate-pulse" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer Skeleton */}
      <footer className="bg-[#0c2a1f] border-t-4 border-[#c89b3c] py-8">
        <div className="max-w-[1180px] mx-auto px-4 flex justify-center">
          <div className="h-3.5 w-64 rounded bg-white/15 animate-pulse" />
        </div>
      </footer>
    </div>
  );
};
