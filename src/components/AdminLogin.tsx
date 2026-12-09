import React, { useState } from 'react';
import { getAdminPassword, setAdminAuth } from '../utils/storage';
import { Shield, Lock, ArrowLeft, KeyRound, AlertCircle, Eye, EyeOff } from 'lucide-react';

interface AdminLoginProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onCancel }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const correctPass = getAdminPassword();
    if (password === correctPass) {
      setAdminAuth(true);
      setErrorMsg('');
      onSuccess();
    } else {
      setErrorMsg('ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড দিন।');
    }
  };

  return (
    <div className="py-16 min-h-[70vh] flex items-center justify-center">
      <div className="wrap w-full max-w-md">
        <div className="bg-white border-t-4 border-[#12432f] border-x border-b border-[#dcd4c0] p-8 rounded-sm shadow-lg">
          <div className="text-center mb-6">
            <div className="w-16 h-16 rounded-full bg-[#12432f] text-[#c89b3c] flex items-center justify-center mx-auto mb-3 shadow-sm">
              <Shield className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-[#12432f]">
              শিবির প্রশাসন লগইন
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              সান্তাহার সরকারি কলেজ শাখা — ওয়েবসাইট নিয়ন্ত্রণ প্যানেল
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-none" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                প্রশাসন পাসওয়ার্ড (Admin Password)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoFocus
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="পাসওয়ার্ড লিখুন"
                  className="w-full pl-9 pr-10 py-2 border border-[#dcd4c0] text-sm rounded-xs focus:outline-none focus:border-emerald-800"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
                  tabIndex={-1}
                  title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-gold text-sm py-2.5 px-4 w-full flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>প্রবেশ করুন</span>
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[#dcd4c0] text-center">
            <button
              onClick={onCancel}
              className="text-xs text-emerald-800 hover:text-emerald-950 font-semibold inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>হোমপেজে ফিরে যান</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
