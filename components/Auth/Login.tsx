
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
// Using @firebase/auth directly to solve resolution issues for functional auth exports
import { signInWithEmailAndPassword, sendPasswordResetEmail } from '@firebase/auth';
import { getDocs, collection, query, where } from 'firebase/firestore';
import { auth, db } from '../../firebase';

const Login: React.FC = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Reset Password States
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetMessage, setResetMessage] = useState({ text: '', type: '' });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let email = identifier;
      
      // If not an email, assume it's a username and find the email
      if (!identifier.includes('@')) {
        const q = query(collection(db, 'users'), where('username', '==', identifier.toLowerCase()));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
          setError('এই ইউজারনেম দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি');
          setLoading(false);
          return;
        }
        email = querySnapshot.docs[0].data().email;
      }

      await signInWithEmailAndPassword(auth, email, password);
      navigate('/');
    } catch (err: any) {
      setError('ভুল ইমেইল/ইউজারনেম অথবা পাসওয়ার্ড');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    setResetLoading(true);
    setResetMessage({ text: '', type: '' });

    try {
      await sendPasswordResetEmail(auth, resetEmail);
      setResetMessage({ 
        text: 'আপনার ইমেইলে পাসওয়ার্ড রিসেট লিঙ্ক পাঠানো হয়েছে। চেক করুন।', 
        type: 'success' 
      });
    } catch (err: any) {
      setResetMessage({ 
        text: 'রিসেট লিঙ্ক পাঠানো যায়নি। ইমেইলটি সঠিক কিনা পুনরায় যাচাই করুন।', 
        type: 'error' 
      });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 border">
        <div className="text-center mb-8">
          <h1 className="text-blue-600 text-5xl font-extrabold tracking-tight">Social Connect</h1>
          <p className="text-gray-500 mt-3 text-lg">Connect with friends and the world.</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded text-sm font-semibold text-center animate-shake">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <input 
            type="text" 
            placeholder="Email or Username" 
            required 
            className="w-full p-4 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500 text-lg"
            value={identifier}
            onChange={e => setIdentifier(e.target.value)}
          />
          <input 
            type="password" 
            placeholder="Password" 
            required 
            className="w-full p-4 border rounded-lg bg-gray-50 focus:bg-white outline-none focus:ring-1 focus:ring-blue-500 text-lg"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg text-xl hover:bg-blue-700 transition shadow-lg disabled:bg-gray-300"
          >
            {loading ? 'Logging in...' : 'Log In'}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button 
            onClick={() => setShowResetModal(true)} 
            className="text-blue-600 text-sm font-semibold hover:underline"
          >
            Forgotten password?
          </button>
        </div>

        <hr className="my-6" />

        <div className="text-center">
          <Link 
            to="/register" 
            className="inline-block bg-green-500 text-white font-bold px-6 py-3 rounded-lg hover:bg-green-600 transition"
          >
            Create New Account
          </Link>
        </div>
      </div>

      {/* Forgotten Password Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-2xl animate-pop-in">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-black text-gray-800">পাসওয়ার্ড পুনরুদ্ধার</h3>
              <button onClick={() => { setShowResetModal(false); setResetMessage({text:'', type:''}); }} className="text-gray-400 hover:text-gray-600">
                <i className="fas fa-times text-xl"></i>
              </button>
            </div>

            <p className="text-sm text-gray-500 mb-6 leading-relaxed">
              আপনার অ্যাকাউন্টের সাথে রেজিস্টার্ড ইমেইল এড্রেসটি নিচে দিন। আমরা একটি রিসেট লিঙ্ক পাঠাবো।
            </p>

            {resetMessage.text && (
              <div className={`mb-4 p-3 rounded text-xs font-bold ${resetMessage.type === 'success' ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100'}`}>
                {resetMessage.text}
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <input 
                type="email" 
                placeholder="Email Address" 
                required 
                className="w-full p-3 border rounded-xl bg-gray-50 outline-none focus:ring-1 focus:ring-blue-500"
                value={resetEmail}
                onChange={e => setResetEmail(e.target.value)}
              />
              <div className="flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setShowResetModal(false)}
                  className="flex-1 py-3 font-bold text-gray-500 hover:bg-gray-100 rounded-xl transition-colors"
                >
                  বাতিল করুন
                </button>
                <button 
                  type="submit" 
                  disabled={resetLoading || !resetEmail}
                  className="flex-1 bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-100 disabled:bg-gray-300"
                >
                  {resetLoading ? 'প্রসেসিং...' : 'লিঙ্ক পাঠান'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
