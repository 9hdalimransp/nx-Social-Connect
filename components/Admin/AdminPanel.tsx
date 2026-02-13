
import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, setDoc, arrayUnion, arrayRemove, deleteDoc, addDoc, deleteField } from 'firebase/firestore';
import { db } from '../../firebase';
import { UserProfile, Group, SystemSettings, Ad } from '../../types';
import { VerifyBadge } from '../../constants';
import { uploadToImgBD } from '../../services/imageService';

const ADMIN_FB_URL = "https://www.facebook.com/nx.al.imran.s";
const DEFAULT_BOT_TOKEN = "8320400111:AAGV2yNnZxBrgLPZGNGx022QDrcnV11tDVQ";

interface Props {
  profile: UserProfile;
}

const AdminPanel: React.FC<Props> = ({ profile }) => {
  const [activeTab, setActiveTab] = useState<'users' | 'groups' | 'ads' | 'settings'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({ telegramBotToken: '', imgbdApiKeys: [], sponsoredAds: [] });
  const [loading, setLoading] = useState(false);
  const [actionUid, setActionUid] = useState<string | null>(null);
  
  const [userSearch, setUserSearch] = useState('');
  const [adTitle, setAdTitle] = useState('');
  const [adUrl, setAdUrl] = useState('');
  const [adExpiry, setAdExpiry] = useState('');
  const [adFile, setAdFile] = useState<File | null>(null);
  const [newApiKey, setNewApiKey] = useState('');
  const [tgToken, setTgToken] = useState('');
  const [verifyDuration, setVerifyDuration] = useState<Record<string, string>>({});
  
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [alertText, setAlertText] = useState('');
  const [broadcastText, setBroadcastText] = useState('');

  useEffect(() => {
    // CRITICAL: Always map doc.id to ensure updateDoc works correctly
    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map(d => ({ ...d.data(), uid: d.id } as UserProfile)));
    });
    const unsubGroups = onSnapshot(collection(db, 'groups'), (snap) => {
      setGroups(snap.docs.map(d => ({ id: d.id, ...d.data() } as Group)));
    });
    const unsubSettings = onSnapshot(doc(db, 'system', 'settings'), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setSettings({
          telegramBotToken: data.telegramBotToken || '',
          imgbdApiKeys: data.imgbdApiKeys || [],
          sponsoredAds: data.sponsoredAds || []
        });
        setTgToken(data.telegramBotToken || '');
      }
    });

    return () => {
      unsubUsers();
      unsubGroups();
      unsubSettings();
    };
  }, []);

  const sendTelegramMsg = async (chatId: string, text: string) => {
    try {
      const token = settings.telegramBotToken || DEFAULT_BOT_TOKEN;
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' })
      });
    } catch (e) { console.error("Admin TG Error", e); }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.username.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
    (u.phone && u.phone.includes(userSearch))
  ).sort((a, b) => b.createdAt - a.createdAt);

  const handleVerify = async (userId: string) => {
    const days = parseInt(verifyDuration[userId] || '30');
    const expiry = Date.now() + (days * 86400000);
    try {
      setActionUid(userId);
      await updateDoc(doc(db, 'users', userId), {
        isVerified: true,
        verifyBadgeExpiry: expiry
      });
      alert('ভেরিফিকেশন সফল হয়েছে।');
    } catch (e) { alert('ত্রুটি হয়েছে।'); }
    finally { setActionUid(null); }
  };

  const handleRemoveVerify = async (userId: string) => {
    if (!window.confirm('আপনি কি নিশ্চিত যে এই ইউজারের ভেরিফিকেশন ব্যাজটি কেটে দিতে চান?')) return;
    try {
      setActionUid(userId);
      await updateDoc(doc(db, 'users', userId), {
        isVerified: false,
        verifyBadgeExpiry: deleteField()
      });
      alert('ভেরিফিকেশন সফলভাবে রিমুভ করা হয়েছে।');
    } catch (e) { alert('ত্রুটি হয়েছে।'); }
    finally { setActionUid(null); }
  };

  const handleBlockToggle = async (userId: string, currentStatus: boolean) => {
    try {
      await updateDoc(doc(db, 'users', userId), { isBlocked: !currentStatus });
    } catch (e) { alert('অ্যাকশন ব্যর্থ হয়েছে।'); }
  };

  const handleBroadcast = async () => {
    if (!broadcastText.trim()) return alert('মেসেজ লিখুন!');
    if (!window.confirm(`${users.length} জন ইউজারকে ব্রডকাস্ট পাঠাতে চান?`)) return;
    
    setLoading(true);
    try {
      for (const u of users) {
        await addDoc(collection(db, 'notifications'), {
          userId: u.uid,
          fromId: 'system',
          fromName: 'Administrator',
          type: 'message',
          text: broadcastText,
          link: '/',
          isRead: false,
          createdAt: Date.now()
        });
        if (u.telegramChatId) {
          await sendTelegramMsg(u.telegramChatId, `📢 <b>অ্যাডমিন ঘোষণা:</b>\n\n${broadcastText}`);
        }
      }
      alert('ব্রডকাস্ট সফলভাবে পাঠানো হয়েছে।');
      setBroadcastText('');
    } catch (err) { alert('কিছু সমস্যা হয়েছে।'); }
    finally { setLoading(false); }
  };

  const sendDirectAlert = async () => {
    if (!targetUserId || !alertText.trim()) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'notifications'), {
        userId: targetUserId,
        fromId: 'system',
        fromName: 'Administrator',
        type: 'message',
        text: alertText,
        link: '/',
        isRead: false,
        createdAt: Date.now()
      });
      const target = users.find(u => u.uid === targetUserId);
      if (target?.telegramChatId) {
        await sendTelegramMsg(target.telegramChatId, `🔔 <b>সরাসরি অ্যাডমিন নোটিশ:</b>\n\n${alertText}`);
      }
      alert('মেসেজ পাঠানো হয়েছে।');
      setAlertText('');
      setTargetUserId(null);
    } catch (e) { alert('ব্যর্থ হয়েছে।'); }
    finally { setLoading(false); }
  };

  const handleAddAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adTitle || !adUrl || !adExpiry || !adFile) return alert('সব তথ্য দিন।');
    setLoading(true);
    try {
      const imageUrl = await uploadToImgBD(adFile);
      if (!imageUrl) throw new Error('ইমেজ আপলোড ফেইল।');
      const newAd: Ad = {
        id: Date.now().toString(),
        title: adTitle,
        imageUrl,
        targetUrl: adUrl,
        expiryDate: new Date(adExpiry).getTime()
      };
      await updateDoc(doc(db, 'system', 'settings'), { sponsoredAds: arrayUnion(newAd) });
      setAdTitle(''); setAdUrl(''); setAdExpiry(''); setAdFile(null);
      alert('অ্যাড সফলভাবে যোগ হয়েছে।');
    } catch (err: any) { alert(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="max-w-6xl mx-auto bg-white rounded-[2rem] shadow-2xl border overflow-hidden min-h-[700px] mb-20 animate-pop-in relative">
      <div className="bg-[#1877F2] p-10 text-white flex justify-between items-center relative overflow-hidden">
        <div className="relative z-10">
          <h1 className="text-3xl font-black uppercase tracking-widest italic">Admin Hub</h1>
          <p className="text-[10px] text-blue-100 font-bold uppercase tracking-[0.4em] mt-2">Authorized System Access</p>
        </div>
        <div className="flex gap-4 relative z-10">
           <div className="bg-white/10 border border-white/20 px-6 py-3 rounded-2xl text-center backdrop-blur-md">
             <p className="text-[8px] uppercase font-black text-blue-200 tracking-widest">Total Users</p>
             <p className="text-2xl font-black text-white">{users.length}</p>
           </div>
        </div>
      </div>

      <div className="flex bg-slate-50 border-b p-1">
        {(['users', 'groups', 'ads', 'settings'] as const).map(tab => (
          <button 
            key={tab} onClick={() => setActiveTab(tab)}
            className={`flex-1 py-4 font-black uppercase text-[10px] tracking-widest transition-all rounded-xl ${activeTab === tab ? 'bg-white text-blue-600 shadow-md' : 'text-slate-400 hover:text-slate-600'}`}
          >
            {tab === 'users' ? 'User Management' : tab === 'groups' ? 'Groups' : tab === 'ads' ? 'Ad Manager' : 'System Settings'}
          </button>
        ))}
      </div>

      <div className="p-8">
        {activeTab === 'users' && (
          <div className="space-y-8">
            <div className="relative max-w-2xl mx-auto">
              <i className="fas fa-search absolute left-6 top-1/2 -translate-y-1/2 text-slate-400"></i>
              <input 
                type="text" 
                placeholder="নাম, ইউজারনেম বা ইমেইল দিয়ে সার্চ করুন..." 
                value={userSearch} 
                onChange={e => setUserSearch(e.target.value)}
                className="w-full bg-slate-100 border-2 border-transparent rounded-[1.5rem] py-5 pl-14 pr-8 outline-none focus:bg-white focus:border-blue-500/20 font-bold text-sm shadow-inner transition-all"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredUsers.map(u => (
                <div key={u.uid} className={`bg-white border p-6 rounded-[2rem] border-slate-100 shadow-sm hover:shadow-xl transition-all flex flex-col relative group ${u.isBlocked ? 'bg-red-50/30' : ''}`}>
                  <div className="flex items-center space-x-4 mb-6">
                    <img src={u.profilePic || `https://ui-avatars.com/api/?name=${u.name}&background=random`} className="w-14 h-14 rounded-2xl object-cover border-2 shadow-sm" alt="" />
                    <div className="truncate flex-1">
                      <p className="font-black text-[14px] flex items-center gap-1 truncate">
                        {u.name} {u.isVerified && <VerifyBadge />}
                      </p>
                      <p className="text-[10px] text-blue-600 font-black uppercase tracking-widest">@{u.username}</p>
                      <p className="text-[9px] text-slate-400 font-bold truncate">{u.phone || 'No Phone'}</p>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-2xl p-4 mb-4 border border-slate-100 flex-1">
                    {u.isVerified ? (
                      <div className="space-y-2">
                         <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-widest text-blue-500">
                           <span>Status</span>
                           <span className="bg-blue-100 px-2 py-0.5 rounded text-blue-600">Verified</span>
                         </div>
                         <p className="text-[8px] text-slate-400 font-bold italic text-center">Expiry: {new Date(u.verifyBadgeExpiry || 0).toLocaleDateString()}</p>
                         <button 
                           onClick={() => handleRemoveVerify(u.uid)} 
                           disabled={actionUid === u.uid}
                           className="w-full bg-red-100 text-red-600 text-[10px] font-black uppercase py-3 rounded-xl border border-red-200 hover:bg-red-600 hover:text-white transition-all shadow-sm"
                         >
                           {actionUid === u.uid ? <i className="fas fa-spinner fa-spin"></i> : 'Remove Badge'}
                         </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <input 
                            type="number" 
                            value={verifyDuration[u.uid] || '30'} 
                            onChange={e => setVerifyDuration({...verifyDuration, [u.uid]: e.target.value})}
                            className="w-20 bg-white border rounded-xl px-3 py-2 text-xs font-bold outline-none"
                            placeholder="দিন"
                          />
                          <button 
                            onClick={() => handleVerify(u.uid)} 
                            disabled={actionUid === u.uid}
                            className="flex-1 bg-blue-600 text-white text-[10px] font-black uppercase py-3 rounded-xl shadow-lg hover:bg-blue-700 transition-all"
                          >
                            {actionUid === u.uid ? <i className="fas fa-spinner fa-spin"></i> : 'Verify'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <button 
                      onClick={() => handleBlockToggle(u.uid, !!u.isBlocked)} 
                      className={`text-[9px] font-black uppercase py-3 rounded-xl transition-all shadow-sm ${u.isBlocked ? 'bg-green-600 text-white' : 'bg-slate-900 text-white hover:bg-red-500'}`}
                    >
                      {u.isBlocked ? 'Unblock' : 'Block User'}
                    </button>
                    <button 
                      onClick={() => setTargetUserId(u.uid)} 
                      className="bg-white border border-slate-200 text-slate-700 text-[9px] font-black uppercase py-3 rounded-xl hover:bg-slate-100 transition-all shadow-sm"
                    >
                      Alert Msg
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'groups' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             {groups.map(g => (
               <div key={g.id} className={`bg-white border p-6 rounded-[2rem] flex items-center justify-between transition-all ${g.isSuspended ? 'border-red-100 bg-red-50/30 grayscale' : 'border-slate-100 shadow-sm'}`}>
                  <div className="flex items-center space-x-4">
                    <img src={g.image || `https://ui-avatars.com/api/?name=${g.name}`} className="w-12 h-12 rounded-2xl object-cover shadow-sm border" alt="" />
                    <div className="truncate max-w-[120px]">
                      <p className="font-black text-sm truncate text-slate-800">{g.name}</p>
                      <p className={`text-[8px] font-black uppercase mt-1 ${g.isSuspended ? 'text-red-500' : 'text-green-500'}`}>{g.isSuspended ? 'Suspended' : 'Active'}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => updateDoc(doc(db, 'groups', g.id), { isSuspended: !g.isSuspended })}
                    className={`text-[9px] font-black uppercase px-5 py-3 rounded-xl border-2 transition-all ${g.isSuspended ? 'bg-green-50 text-green-600 border-green-100' : 'bg-red-50 text-red-600 border-red-100 hover:bg-red-600 hover:text-white'}`}
                  >
                    {g.isSuspended ? 'Restore' : 'Suspend'}
                  </button>
               </div>
             ))}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-3xl mx-auto space-y-10">
             <div className="bg-gradient-to-br from-[#1e293b] to-[#0f172a] rounded-[2.5rem] p-10 text-white shadow-2xl relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-2xl font-black uppercase tracking-[0.2em] mb-4 flex items-center">
                    <i className="fas fa-broadcast-tower mr-4 text-blue-400 animate-pulse"></i> Global Broadcast
                  </h3>
                  <p className="text-sm opacity-60 mb-8 font-medium">এই মেসেজটি সকল রেজিস্ট্রার্ড ইউজারের কাছে চলে যাবে।</p>
                  <textarea 
                    value={broadcastText} onChange={e => setBroadcastText(e.target.value)}
                    placeholder="মেসেজ লিখুন..."
                    className="w-full bg-white/5 border border-white/10 rounded-3xl p-6 outline-none focus:bg-white/10 placeholder-white/20 text-sm mb-6 min-h-[160px]"
                  />
                  <button 
                    onClick={handleBroadcast} 
                    disabled={loading || !broadcastText.trim()}
                    className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black uppercase tracking-widest hover:bg-blue-500 transition-all disabled:opacity-50"
                  >
                    {loading ? 'Sending...' : 'Start Global Broadcast'}
                  </button>
                </div>
             </div>

             <div className="bg-slate-50 p-8 rounded-[2.5rem] border-2 border-dashed border-slate-200 space-y-6">
                <h3 className="font-black text-[12px] uppercase flex items-center text-slate-800 tracking-widest">
                  <i className="fas fa-terminal mr-3 text-blue-600"></i> API Assets (ImgBB)
                </h3>
                <div className="flex gap-3">
                  <input 
                    type="text" value={newApiKey} onChange={e => setNewApiKey(e.target.value)} 
                    placeholder="Add ImgBB API Key..." 
                    className="flex-1 p-4 rounded-xl border-none shadow-sm outline-none bg-white font-mono text-xs" 
                  />
                  <button 
                    onClick={() => {
                      if (newApiKey.trim()) {
                        updateDoc(doc(db, 'system', 'settings'), { imgbdApiKeys: arrayUnion(newApiKey.trim()) });
                        setNewApiKey('');
                      }
                    }} 
                    className="bg-slate-900 text-white px-8 rounded-xl font-black uppercase text-[10px] tracking-widest"
                  >
                    Add
                  </button>
                </div>
                <div className="space-y-2">
                  {settings.imgbdApiKeys?.map(key => (
                    <div key={key} className="flex justify-between items-center p-3 bg-white border rounded-xl text-[10px] font-mono">
                      <span className="truncate flex-1">{key}</span>
                      <button onClick={() => updateDoc(doc(db, 'system', 'settings'), { imgbdApiKeys: arrayRemove(key) })} className="text-red-500 ml-4"><i className="fas fa-trash"></i></button>
                    </div>
                  ))}
                </div>
             </div>
          </div>
        )}

        {activeTab === 'ads' && (
           <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 bg-slate-50 p-8 rounded-[2.5rem] border shadow-inner">
              <h3 className="font-black text-sm uppercase mb-8 text-slate-800 tracking-widest">New Campaign</h3>
              <form onSubmit={handleAddAd} className="space-y-6">
                <input type="text" value={adTitle} onChange={e => setAdTitle(e.target.value)} placeholder="Title" className="w-full p-4 rounded-xl border-none shadow-sm font-bold text-sm outline-none" />
                <input type="url" value={adUrl} onChange={e => setAdUrl(e.target.value)} placeholder="URL" className="w-full p-4 rounded-xl border-none shadow-sm font-bold text-sm outline-none" />
                <input type="date" value={adExpiry} onChange={e => setAdExpiry(e.target.value)} className="w-full p-4 rounded-xl border-none shadow-sm font-bold text-sm outline-none" />
                <input type="file" onChange={e => setAdFile(e.target.files?.[0] || null)} className="w-full text-xs" />
                <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-5 rounded-2xl font-black uppercase text-xs tracking-widest shadow-2xl hover:bg-blue-700 transition-all">
                  {loading ? 'Processing...' : 'Deploy Ad'}
                </button>
              </form>
            </div>
            
            <div className="lg:col-span-7">
              <h3 className="font-black text-sm uppercase mb-8 text-slate-800 tracking-widest">Running Ads</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {settings.sponsoredAds?.map(ad => (
                  <div key={ad.id} className="bg-white border p-4 rounded-[2rem] shadow-sm relative group overflow-hidden">
                    <img src={ad.imageUrl} className="w-full h-40 object-cover rounded-2xl mb-4" alt="" />
                    <p className="font-black text-sm truncate px-1 text-slate-800">{ad.title}</p>
                    <div className="flex justify-between items-center mt-3 px-1">
                      <p className="text-[9px] text-slate-400 font-bold uppercase">Expiry: {new Date(ad.expiryDate).toLocaleDateString()}</p>
                      <button onClick={async () => await updateDoc(doc(db,'system','settings'), {sponsoredAds: arrayRemove(ad)})} className="text-red-500 hover:text-red-700 p-2 rounded-xl bg-red-50">
                        <i className="fas fa-trash-alt text-xs"></i>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {targetUserId && (
        <div className="fixed inset-0 bg-slate-900/80 z-[300] flex items-center justify-center p-8 backdrop-blur-md animate-fade-in">
           <div className="bg-white rounded-[2.5rem] w-full max-w-md p-10 shadow-2xl animate-pop-in border border-slate-100">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-xl font-black uppercase tracking-widest text-slate-900">Direct Alert</h3>
                <button onClick={() => setTargetUserId(null)} className="text-slate-400 hover:text-slate-900 transition-all"><i className="fas fa-times text-xl"></i></button>
              </div>
              <p className="text-xs text-slate-500 mb-6 font-bold">@<span className="text-blue-600 font-black">{users.find(u => u.uid === targetUserId)?.username}</span> কে মেসেজ পাঠান।</p>
              <textarea 
                value={alertText} 
                onChange={e => setAlertText(e.target.value)}
                placeholder="মেসেজ লিখুন..."
                className="w-full bg-slate-50 rounded-[2rem] p-6 text-sm font-bold outline-none border-2 border-transparent focus:border-blue-500/20 mb-8 min-h-[140px]"
              />
              <div className="flex gap-4">
                <button onClick={() => setTargetUserId(null)} className="flex-1 py-4 text-slate-400 font-black uppercase text-[10px]">Cancel</button>
                <button onClick={sendDirectAlert} disabled={loading} className="flex-2 bg-blue-600 text-white py-4 px-8 rounded-2xl font-black uppercase text-[10px] shadow-xl hover:scale-105 transition-all">
                  Send Alert
                </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;
