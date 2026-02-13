
import React, { useState, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, type User } from '@firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { UserProfile } from './types';

// Components
import Navbar from './components/Layout/Navbar';
import Sidebar from './components/Layout/Sidebar';
import Home from './components/Feed/Home';
import Login from './components/Auth/Login';
import Register from './components/Auth/Register';
import TelegramSetup from './components/Auth/TelegramSetup';
import Profile from './components/Profile/Profile';
import Chat from './components/Chat/Chat';
import Groups from './components/Groups/Groups';
import WorldChat from './components/World/WorldChat';
import AdminPanel from './components/Admin/AdminPanel';
import SinglePost from './components/Feed/SinglePost';
import Friends from './components/Friends/Friends';

interface ProtectedRouteProps {
  user: User | null;
  profile: UserProfile | null;
  children?: React.ReactNode;
}

const ProtectedRoute = ({ user, profile, children }: ProtectedRouteProps) => {
  if (!user) return <Navigate to="/login" />;

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <div className="text-blue-600 flex flex-col items-center">
          <i className="fas fa-circle-notch fa-spin text-4xl mb-4"></i>
          <p className="font-semibold">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile.telegramChatId) return <Navigate to="/setup" />;

  if (profile.isBlocked) {
    return (
      <div className="flex items-center justify-center h-screen bg-white text-gray-900 p-6 text-center">
        <div className="max-w-md w-full animate-pop-in">
          <div className="w-24 h-24 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-4xl mx-auto mb-6 shadow-xl shadow-red-50">
            <i className="fas fa-user-slash"></i>
          </div>
          <h2 className="text-3xl font-black uppercase tracking-tighter mb-4">Account Restricted</h2>
          <p className="text-gray-500 font-medium leading-relaxed mb-8">
            Your access has been restricted by system security. To recover your account or appeal, please contact the administrator.
          </p>
          <a 
            href="https://www.facebook.com/nx.al.imran.s" 
            target="_blank" 
            rel="noopener noreferrer"
            className="block w-full bg-blue-600 text-white font-black py-4 rounded-2xl shadow-xl shadow-blue-100 hover:scale-105 transition-transform mb-4"
          >
            Contact Administrator
          </a>
          <button onClick={() => auth.signOut()} className="text-gray-400 font-bold hover:text-gray-600">Log Out</button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const unsubProfile = onSnapshot(doc(db, 'users', u.uid), (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            setProfile(null);
          }
          setLoading(false);
        });
        return () => unsubProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-100">
        <div className="text-blue-600 flex flex-col items-center">
          <i className="fas fa-circle-notch fa-spin text-4xl mb-4"></i>
          <p className="font-semibold animate-pulse tracking-widest uppercase text-xs">Social Connect</p>
        </div>
      </div>
    );
  }

  const isAdmin = user?.email === 'admin@nxalimrans.com' || profile?.isAdmin;

  return (
    <HashRouter>
      <div className="min-h-screen bg-gray-100">
        {user && profile?.telegramChatId && <Navbar profile={profile} />}
        <div className={`pt-14 ${user && profile?.telegramChatId ? 'flex' : ''}`}>
          {user && profile?.telegramChatId && (
            <aside className="hidden lg:block w-72 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto">
              <Sidebar profile={profile} />
            </aside>
          )}
          <main className="flex-1 px-2 py-4">
            <Routes>
              <Route path="/login" element={!user ? <Login /> : <Navigate to="/" />} />
              <Route path="/register" element={!user ? <Register /> : <Navigate to="/" />} />
              <Route path="/setup" element={user ? <TelegramSetup profile={profile} /> : <Navigate to="/login" />} />
              
              <Route path="/" element={<ProtectedRoute user={user} profile={profile}><Home profile={profile!} /></ProtectedRoute>} />
              <Route path="/profile/:username" element={<ProtectedRoute user={user} profile={profile}><Profile currentUser={profile!} /></ProtectedRoute>} />
              <Route path="/friends" element={<ProtectedRoute user={user} profile={profile}><Friends profile={profile!} /></ProtectedRoute>} />
              <Route path="/messages" element={<ProtectedRoute user={user} profile={profile}><Chat profile={profile!} /></ProtectedRoute>} />
              <Route path="/messages/:targetId" element={<ProtectedRoute user={user} profile={profile}><Chat profile={profile!} /></ProtectedRoute>} />
              <Route path="/groups" element={<ProtectedRoute user={user} profile={profile}><Groups profile={profile!} /></ProtectedRoute>} />
              <Route path="/world" element={<ProtectedRoute user={user} profile={profile}><WorldChat profile={profile!} /></ProtectedRoute>} />
              
              <Route path="/admin" element={isAdmin ? <AdminPanel profile={profile!} /> : <Navigate to="/" />} />
              
              <Route path="/post/:postId" element={<SinglePost user={profile} />} />
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
        </div>
      </div>
    </HashRouter>
  );
};

export default App;
