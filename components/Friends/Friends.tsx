
import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, updateDoc, arrayUnion, arrayRemove, onSnapshot, limit } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase';
import { UserProfile } from '../../types';
import { VerifyBadge } from '../../constants';

const ADMIN_BOT_TOKEN = "8320400111:AAGV2yNnZxBrgLPZGNGx022QDrcnV11tDVQ";

interface Props {
  profile: UserProfile;
}

const Friends: React.FC<Props> = ({ profile }) => {
  const [activeTab, setActiveTab] = useState<'discovery' | 'requests' | 'friends'>('discovery');
  const [searchTerm, setSearchTerm] = useState('');
  const [discoveryUsers, setDiscoveryUsers] = useState<UserProfile[]>([]);
  const [pendingRequests, setPendingRequests] = useState<UserProfile[]>([]);
  const [friendsList, setFriendsList] = useState<UserProfile[]>([]);
  const [hiddenDiscovery, setHiddenDiscovery] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Load hidden discovery users from localStorage (for 24h logic)
  useEffect(() => {
    const saved = localStorage.getItem(`hidden_discovery_${profile.uid}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      const now = Date.now();
      // Clean up expired entries
      const filtered = Object.fromEntries(
        Object.entries(parsed).filter(([_, expiry]: any) => expiry > now)
      );
      setHiddenDiscovery(filtered as Record<string, number>);
    }
  }, [profile.uid]);

  // Fetch Discovery Users
  useEffect(() => {
    const fetchDiscovery = async () => {
      setLoading(true);
      const q = query(collection(db, 'users'), limit(50));
      const snap = await getDocs(q);
      const currentFriends = profile.friends || [];
      const sent = profile.friendRequestsSent || [];
      const received = profile.friendRequestsReceived || [];
      const now = Date.now();

      const filtered = snap.docs
        .map(d => d.data() as UserProfile)
        .filter(u => {
          if (u.uid === profile.uid) return false;
          if (currentFriends.includes(u.uid)) return false;
          if (sent.includes(u.uid)) return false;
          if (received.includes(u.uid)) return false;
          // Check if hidden for 24h
          if (hiddenDiscovery[u.uid] && hiddenDiscovery[u.uid] > now) return false;
          return true;
        });
      setDiscoveryUsers(filtered);
      setLoading(false);
    };

    if (activeTab === 'discovery') fetchDiscovery();
  }, [activeTab, profile.uid, profile.friends, profile.friendRequestsSent, profile.friendRequestsReceived, hiddenDiscovery]);

  // Listen to Requests
  useEffect(() => {
    const requests = profile.friendRequestsReceived || [];
    if (requests.length > 0) {
      const unsub = onSnapshot(query(collection(db, 'users'), where('uid', 'in', requests)), (snap) => {
        setPendingRequests(snap.docs.map(d => d.data() as UserProfile));
      });
      return () => unsub();
    } else setPendingRequests([]);
  }, [profile.friendRequestsReceived]);

  // Listen to Friends
  useEffect(() => {
    const friends = profile.friends || [];
    if (friends.length > 0) {
      const unsub = onSnapshot(query(collection(db, 'users'), where('uid', 'in', friends)), (snap) => {
        setFriendsList(snap.docs.map(d => d.data() as UserProfile));
      });
      return () => unsub();
    } else setFriendsList([]);
  }, [profile.friends]);

  const sendTelegramMsg = async (chatId: string, text: string) => {
    try {
      await fetch(`https://api.telegram.org/bot${ADMIN_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' })
      });
    } catch (e) { console.error("Friend TG Error", e); }
  };

  const handleSendRequest = async (target: UserProfile) => {
    await updateDoc(doc(db, 'users', profile.uid), { friendRequestsSent: arrayUnion(target.uid) });
    await updateDoc(doc(db, 'users', target.uid), { friendRequestsReceived: arrayUnion(profile.uid) });
    
    if (target.telegramChatId) {
      await sendTelegramMsg(target.telegramChatId, `👋 <b>নতুন ফ্রেন্ড রিকুয়েস্ট!</b>\n\n<b>${profile.name}</b> আপনাকে ফ্রেন্ড রিকুয়েস্ট পাঠিয়েছে।\n\nঅ্যাপে ঢুকে একসেপ্ট করুন।`);
    }
    alert(`Request sent to ${target.name}`);
  };

  const handleRemoveDiscovery = (uid: string) => {
    const expiry = Date.now() + (24 * 60 * 60 * 1000); // 24 Hours
    const newHidden = { ...hiddenDiscovery, [uid]: expiry };
    setHiddenDiscovery(newHidden);
    localStorage.setItem(`hidden_discovery_${profile.uid}`, JSON.stringify(newHidden));
  };

  const handleAccept = async (targetId: string) => {
    await updateDoc(doc(db, 'users', profile.uid), { friends: arrayUnion(targetId), friendRequestsReceived: arrayRemove(targetId) });
    await updateDoc(doc(db, 'users', targetId), { friends: arrayUnion(profile.uid), friendRequestsSent: arrayRemove(targetId) });
  };

  const handleReject = async (targetId: string) => {
    await updateDoc(doc(db, 'users', profile.uid), { friendRequestsReceived: arrayRemove(targetId) });
    await updateDoc(doc(db, 'users', targetId), { friendRequestsSent: arrayRemove(profile.uid) });
  };

  const filteredDiscovery = discoveryUsers.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const defaultAvatar = (name: string) => `https://ui-avatars.com/api/?name=${name}&background=random`;

  return (
    <div className="max-w-4xl mx-auto space-y-6 mb-20 px-2 md:px-0">
      {/* Tab Navigation */}
      <div className="bg-white rounded-3xl shadow-sm border p-2 flex overflow-x-auto gap-1">
        {(['discovery', 'requests', 'friends'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-3 px-4 rounded-2xl font-black uppercase text-[10px] tracking-widest transition-all whitespace-nowrap ${activeTab === tab ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:bg-gray-50'}`}
          >
            {tab === 'discovery' && <i className="fas fa-search mr-2"></i>}
            {tab === 'requests' && <i className="fas fa-user-plus mr-2"></i>}
            {tab === 'friends' && <i className="fas fa-user-friends mr-2"></i>}
            {tab} 
            {tab === 'requests' && pendingRequests.length > 0 && (
              <span className="ml-2 bg-red-500 text-white px-2 py-0.5 rounded-full text-[9px]">{pendingRequests.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Discovery Section */}
      {activeTab === 'discovery' && (
        <div className="space-y-6 animate-pop-in">
          <div className="bg-white p-4 rounded-3xl shadow-sm border">
            <input 
              type="text" placeholder="Search new people..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-gray-50 border-none rounded-2xl py-4 px-6 outline-none focus:ring-2 focus:ring-blue-500 font-bold text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {loading ? (
              <div className="col-span-full py-20 text-center"><i className="fas fa-circle-notch fa-spin text-blue-600 text-3xl"></i></div>
            ) : filteredDiscovery.map(u => (
              <div key={u.uid} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between group">
                <div className="flex items-center space-x-4">
                  <img src={u.profilePic || defaultAvatar(u.name)} className="w-14 h-14 rounded-2xl object-cover border" alt="" />
                  <div className="truncate max-w-[120px] md:max-w-[180px]">
                    <p className="font-extrabold text-sm flex items-center">{u.name} {u.isVerified && <VerifyBadge />}</p>
                    <p className="text-[10px] text-gray-400 font-bold">@{u.username}</p>
                  </div>
                </div>
                <div className="flex space-x-2">
                  <button onClick={() => handleRemoveDiscovery(u.uid)} className="w-10 h-10 bg-gray-100 text-gray-400 rounded-xl hover:bg-red-50 hover:text-red-500 transition-colors">
                    <i className="fas fa-times"></i>
                  </button>
                  <button onClick={() => handleSendRequest(u)} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-blue-100 hover:scale-105 active:scale-95 transition-all">
                    Add Friend
                  </button>
                </div>
              </div>
            ))}
            {!loading && filteredDiscovery.length === 0 && (
              <div className="col-span-full py-20 bg-white rounded-3xl border border-dashed text-center text-gray-400 italic">
                No users found to discover.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Requests Section */}
      {activeTab === 'requests' && (
        <div className="space-y-4 animate-pop-in">
          {pendingRequests.map(u => (
            <div key={u.uid} className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <img src={u.profilePic || defaultAvatar(u.name)} className="w-14 h-14 rounded-2xl object-cover border" alt="" />
                <div>
                  <p className="font-extrabold text-gray-800">{u.name} {u.isVerified && <VerifyBadge />}</p>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Wants to be your friend</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleReject(u.uid)} className="flex-1 md:flex-none px-8 py-3 bg-gray-100 text-gray-500 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-gray-200 transition-all">
                  Reject
                </button>
                <button onClick={() => handleAccept(u.uid)} className="flex-1 md:flex-none px-8 py-3 bg-blue-600 text-white rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-lg shadow-blue-100 hover:scale-105 active:scale-95 transition-all">
                  Confirm
                </button>
              </div>
            </div>
          ))}
          {pendingRequests.length === 0 && (
            <div className="py-20 bg-white rounded-3xl border border-dashed text-center text-gray-400 italic">
              <i className="fas fa-user-clock text-4xl mb-4 opacity-20"></i>
              <p>No pending friend requests.</p>
            </div>
          )}
        </div>
      )}

      {/* Friends Section */}
      {activeTab === 'friends' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pop-in">
          {friendsList.map(u => (
            <div key={u.uid} className="bg-white p-4 rounded-3xl border border-gray-100 shadow-sm flex items-center justify-between">
              <div className="flex items-center space-x-4 cursor-pointer" onClick={() => navigate(`/profile/${u.username}`)}>
                <img src={u.profilePic || defaultAvatar(u.name)} className="w-14 h-14 rounded-2xl object-cover border" alt="" />
                <div className="truncate max-w-[120px]">
                  <p className="font-extrabold text-sm truncate">{u.name} {u.isVerified && <VerifyBadge />}</p>
                  <p className="text-[10px] text-green-500 font-black uppercase tracking-widest">Active Friend</p>
                </div>
              </div>
              <div className="flex space-x-2">
                <button onClick={() => navigate(`/profile/${u.username}`)} className="w-11 h-11 bg-gray-50 text-gray-500 rounded-2xl hover:bg-gray-100 transition-colors">
                  <i className="fas fa-user text-xs"></i>
                </button>
                <button onClick={() => navigate(`/messages/${u.uid}`)} className="w-11 h-11 bg-blue-50 text-blue-600 rounded-2xl hover:bg-blue-100 transition-colors shadow-sm">
                  <i className="fas fa-comment-dots text-xs"></i>
                </button>
              </div>
            </div>
          ))}
          {friendsList.length === 0 && (
            <div className="col-span-full py-20 bg-white rounded-3xl border border-dashed text-center text-gray-400 italic">
              <i className="fas fa-users-slash text-4xl mb-4 opacity-20"></i>
              <p>You haven't added any friends yet.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Friends;
