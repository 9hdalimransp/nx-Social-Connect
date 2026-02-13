
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { collection, query, where, onSnapshot, doc, updateDoc, limit } from 'firebase/firestore';
import { auth, db } from '../../firebase';
import { UserProfile, Notification } from '../../types';
import { VerifyBadge } from '../../constants';

interface Props {
  profile: UserProfile;
}

const Navbar: React.FC<Props> = ({ profile }) => {
  const [showMenu, setShowMenu] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminUser = profile.email === 'admin@nxalimrans.com' || profile.isAdmin;

  useEffect(() => {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', profile.uid),
      limit(20)
    );
    const unsub = onSnapshot(q, (snap) => {
      const fetched = snap.docs.map(d => ({ id: d.id, ...d.data() } as Notification));
      setNotifications(fetched.sort((a, b) => b.createdAt - a.createdAt));
    });
    return () => unsub();
  }, [profile.uid]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleLogout = () => { auth.signOut(); navigate('/login'); };
  const isActive = (path: string) => location.pathname === path;

  const markAsRead = async (id: string, link: string) => {
    await updateDoc(doc(db, 'notifications', id), { isRead: true });
    setShowNotifs(false);
    navigate(link);
  };

  const defaultAvatar = `https://ui-avatars.com/api/?name=${profile.name}&background=random`;

  return (
    <nav className="fixed top-0 left-0 right-0 h-14 bg-white shadow-md z-50 flex items-center justify-between px-4">
      {/* Left side: Brand */}
      <div className="flex items-center min-w-[40px]">
        <Link to="/" className="text-blue-600 font-black text-xl tracking-tighter">
          SC
        </Link>
      </div>

      {/* Center: Main Navigation Icons */}
      <div className="flex items-center h-full flex-1 justify-center max-w-md">
        <Link to="/" className={`flex-1 h-full flex items-center justify-center text-xl md:text-2xl border-b-4 transition-all ${isActive('/') ? 'text-blue-600 border-blue-600 bg-blue-50/30' : 'text-gray-500 border-transparent hover:bg-gray-50'}`}>
          <i className="fas fa-house"></i>
        </Link>
        <Link to="/world" title="World Chat" className={`flex-1 h-full flex items-center justify-center text-xl md:text-2xl border-b-4 transition-all ${isActive('/world') ? 'text-blue-600 border-blue-600 bg-blue-50/30' : 'text-gray-500 border-transparent hover:bg-gray-50'}`}>
          <i className="fas fa-globe-americas"></i>
        </Link>
        <Link to="/friends" className={`flex-1 h-full flex items-center justify-center text-xl md:text-2xl border-b-4 relative transition-all ${isActive('/friends') ? 'text-blue-600 border-blue-600 bg-blue-50/30' : 'text-gray-500 border-transparent hover:bg-gray-50'}`}>
          <i className="fas fa-user-friends"></i>
          {profile.friendRequestsReceived?.length > 0 && (
            <span className="absolute top-2 right-1/4 bg-red-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold border-2 border-white shadow-sm">
              {profile.friendRequestsReceived.length}
            </span>
          )}
        </Link>
        <Link to="/groups" className={`flex-1 h-full flex items-center justify-center text-xl md:text-2xl border-b-4 transition-all ${isActive('/groups') ? 'text-blue-600 border-blue-600 bg-blue-50/30' : 'text-gray-500 border-transparent hover:bg-gray-50'}`}>
          <i className="fas fa-users"></i>
        </Link>
      </div>

      {/* Right side: Action Icons */}
      <div className="flex items-center space-x-2 min-w-[120px] justify-end">
        <button 
          className="w-9 h-9 md:w-10 md:h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 text-gray-700 transition-colors" 
          onClick={() => navigate('/messages')}
        >
          <i className="fas fa-comment-dots text-sm md:text-base"></i>
        </button>
        
        <div className="relative">
          <button 
            className={`w-9 h-9 md:w-10 md:h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 text-gray-700 transition-colors ${showNotifs ? 'bg-blue-50 text-blue-600' : ''}`} 
            onClick={() => setShowNotifs(!showNotifs)}
          >
            <i className="fas fa-bell text-sm md:text-base"></i>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold border-2 border-white shadow-sm">
                {unreadCount}
              </span>
            )}
          </button>
          
          {showNotifs && (
            <div className="absolute right-[-40px] md:right-0 mt-2 w-[280px] md:w-80 bg-white rounded-2xl shadow-2xl border p-2 z-50 animate-pop-in">
              <div className="p-3 border-b"><h3 className="font-extrabold text-lg">Notifications</h3></div>
              <div className="max-h-[70vh] overflow-y-auto space-y-1 custom-scrollbar p-1">
                {notifications.map(n => (
                  <div key={n.id} onClick={() => markAsRead(n.id, n.link)} className={`p-3 flex items-center space-x-3 rounded-xl cursor-pointer hover:bg-gray-50 ${n.isRead ? 'opacity-60' : 'bg-blue-50/50'}`}>
                    <img src={n.fromPic || `https://ui-avatars.com/api/?name=${n.fromName}&background=random`} className="w-10 h-10 rounded-full border shrink-0 object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs leading-tight text-gray-800 line-clamp-2"><span className="font-bold">{n.fromName}</span> {n.text}</p>
                    </div>
                  </div>
                ))}
                {notifications.length === 0 && <div className="p-10 text-center text-gray-400 italic text-sm">No notifications.</div>}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button 
            className={`w-9 h-9 md:w-10 md:h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 text-gray-700 transition-colors ${showMenu ? 'bg-blue-50' : ''}`} 
            onClick={() => setShowMenu(!showMenu)}
          >
            <i className="fas fa-caret-down text-sm md:text-base"></i>
          </button>
          {showMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border p-2 z-50 animate-pop-in">
              <div className="p-3 hover:bg-gray-50 rounded-xl cursor-pointer flex items-center" onClick={() => {setShowMenu(false); navigate(`/profile/${profile.username}`)}}>
                <img src={profile.profilePic || defaultAvatar} className="w-10 h-10 rounded-full mr-3 object-cover shadow-sm border" />
                <div className="truncate">
                  <p className="font-bold text-gray-800 truncate text-sm">{profile.name}</p>
                  <p className="text-gray-500 text-[10px]">See your profile</p>
                </div>
              </div>
              <hr className="my-2 border-gray-100" />
              {isAdminUser && (
                <Link to="/admin" onClick={() => setShowMenu(false)} className="w-full text-left p-3 hover:bg-blue-50 rounded-xl flex items-center text-blue-600 font-bold transition-colors text-sm">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mr-3">
                    <i className="fas fa-user-shield text-xs"></i>
                  </div>
                  Admin Panel
                </Link>
              )}
              <button onClick={handleLogout} className="w-full text-left p-3 hover:bg-red-50 rounded-xl flex items-center text-red-600 font-bold transition-colors text-sm">
                <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center mr-3">
                   <i className="fas fa-sign-out-alt text-xs"></i>
                </div>
                Log Out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
