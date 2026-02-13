
import React, { useState, useEffect, useRef } from 'react';
import { collection, query, onSnapshot, addDoc, doc, updateDoc, arrayUnion, arrayRemove, where, orderBy, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { UserProfile, Group, ChatMessage } from '../../types';
import { uploadToImgBD } from '../../services/imageService';

interface Props {
  profile: UserProfile;
}

const Groups: React.FC<Props> = ({ profile }) => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>('global_chat');
  const [text, setText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAddMembersModal, setShowAddMembersModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [senderProfiles, setSenderProfiles] = useState<Record<string, UserProfile>>({});
  const [uploading, setUploading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const settingsFileRef = useRef<HTMLInputElement>(null);

  const activeGroup = groups.find(g => g.id === activeGroupId);
  const isAdmin = activeGroup?.admins?.includes(profile.uid) || activeGroup?.creatorId === profile.uid || profile.isAdmin;

  useEffect(() => {
    const q = query(collection(db, 'groups'), where('members', 'array-contains', profile.uid));
    const unsub = onSnapshot(q, (snap) => {
      setGroups(snap.docs.map(d => ({ id: d.id, ...d.data() } as Group)));
    });
    return () => unsub();
  }, [profile.uid]);

  useEffect(() => {
    if (!activeGroupId) return;
    const q = query(collection(db, 'groups', activeGroupId, 'messages'), orderBy('createdAt', 'asc'));
    const unsub = onSnapshot(q, (snap) => {
      const fetchedMsgs = snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage));
      setMessages(fetchedMsgs);
      
      const senderIds = Array.from(new Set<string>(fetchedMsgs.map(m => m.senderId)));
      senderIds.forEach((sId: string) => {
        if (!senderProfiles[sId]) {
          onSnapshot(doc(db, 'users', sId), (userSnap) => {
            if (userSnap.exists()) {
              setSenderProfiles(prev => ({ ...prev, [sId]: userSnap.data() as UserProfile }));
            }
          });
        }
      });

      setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    return () => unsub();
  }, [activeGroupId]);

  useEffect(() => {
    if (showAddMembersModal) {
      const friendsList = profile.friends || [];
      const q = query(collection(db, 'users'), where('uid', 'in', friendsList.length > 0 ? friendsList : ['none']));
      getDocs(q).then(snap => setFriends(snap.docs.map(d => d.data() as UserProfile)));
    }
  }, [showAddMembersModal, profile.friends]);

  const handleSend = async (e?: React.FormEvent, imageUrl?: string) => {
    e?.preventDefault();
    if (!activeGroupId || (!text.trim() && !imageUrl)) return;

    if (activeGroup?.isSuspended) return;

    if (activeGroup?.isGlobal && imageUrl) {
      return alert('All User Group allows text only.');
    }

    const canSendImage = activeGroup?.settings?.whoCanSendImage === 'everyone' || isAdmin;
    if (imageUrl && !canSendImage) {
      return alert('Only admins can send images here.');
    }

    await addDoc(collection(db, 'groups', activeGroupId, 'messages'), {
      senderId: profile.uid,
      senderName: profile.name,
      text: text.trim() || null,
      imageUrl: imageUrl || null,
      createdAt: Date.now()
    });
    setText('');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeGroup) {
      setUploading(true);
      const url = await uploadToImgBD(file, activeGroup.settings?.imgBdApiKey);
      if (url) await handleSend(undefined, url);
      setUploading(false);
    }
  };

  const createGroup = async () => {
    if (!newGroupName.trim()) return;
    const gRef = doc(collection(db, 'groups'));
    await setDoc(gRef, {
      name: newGroupName,
      creatorId: profile.uid,
      admins: [profile.uid],
      members: [profile.uid],
      settings: { onlyAdminsCanPost: false, whoCanSendImage: 'everyone' },
      createdAt: Date.now()
    });
    setShowCreateModal(false);
    setActiveGroupId(gRef.id);
    setNewGroupName('');
  };

  const leaveGroup = async () => {
    if (!activeGroupId || activeGroupId === 'global_chat') return;
    if (!window.confirm('Leave this group?')) return;
    await updateDoc(doc(db, 'groups', activeGroupId), { 
      members: arrayRemove(profile.uid),
      admins: arrayRemove(profile.uid)
    });
    setActiveGroupId('global_chat');
  };

  const handleSettingsImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && activeGroup) {
      setUploading(true);
      try {
        const url = await uploadToImgBD(file, activeGroup.settings?.imgBdApiKey);
        if (url) {
          await updateDoc(doc(db, 'groups', activeGroup.id), { image: url });
        }
      } catch (error) {
        console.error(error);
      } finally {
        setUploading(false);
      }
    }
  };

  const defaultAvatar = (name?: string) => `https://ui-avatars.com/api/?name=${name || 'User'}&background=random`;

  return (
    <div className="flex h-[calc(100vh-6rem)] bg-white rounded-2xl shadow-xl overflow-hidden border">
      <div className="w-20 md:w-80 border-r flex flex-col bg-gray-50/50">
        <div className="p-4 border-b flex justify-between items-center bg-white">
          <h2 className="font-black text-lg hidden md:block uppercase tracking-tighter">Groups</h2>
          <button onClick={() => setShowCreateModal(true)} className="text-blue-600 bg-blue-50 w-9 h-9 flex items-center justify-center rounded-xl hover:bg-blue-100 transition-colors shadow-sm">
            <i className="fas fa-plus"></i>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {groups.map(g => (
            <div 
              key={g.id} onClick={() => setActiveGroupId(g.id)}
              className={`p-3 flex items-center space-x-3 cursor-pointer rounded-2xl transition-all ${activeGroupId === g.id ? 'bg-blue-600 text-white shadow-lg' : 'hover:bg-white'}`}
            >
              <div className="relative shrink-0">
                <img src={g.image || defaultAvatar(g.name)} className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-sm" alt="" />
                {g.isSuspended && <div className="absolute inset-0 bg-red-600/60 rounded-xl flex items-center justify-center"><i className="fas fa-lock text-white text-[10px]"></i></div>}
              </div>
              <div className="hidden md:block flex-1 truncate">
                <p className="font-bold text-sm truncate">{g.isGlobal ? '🌍 ' + g.name : g.name}</p>
                <p className={`text-[10px] ${activeGroupId === g.id ? 'opacity-80' : 'text-gray-400'}`}>{g.isSuspended ? 'SUSPENDED' : `${(g.members || []).length} participants`}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-white">
        {activeGroup ? (
          <>
            <div className="p-3 border-b flex items-center justify-between shadow-sm z-10 bg-white">
              <div className="flex items-center space-x-3">
                <img src={activeGroup.image || defaultAvatar(activeGroup.name)} className="w-10 h-10 rounded-xl object-cover border shadow-sm" alt="" />
                <div>
                  <p className="font-black text-sm flex items-center">{activeGroup.name} {activeGroup.isSuspended && <span className="ml-2 text-[8px] bg-red-600 text-white px-2 py-0.5 rounded-full uppercase font-black tracking-widest">Locked</span>}</p>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">{activeGroup.isGlobal ? 'Global Hub' : `${(activeGroup.members || []).length} Members`}</p>
                </div>
              </div>
              <div className="flex space-x-2">
                {!activeGroup.isGlobal && !activeGroup.isSuspended && (
                  <>
                    <button onClick={() => setShowAddMembersModal(true)} className="text-blue-600 p-2 hover:bg-blue-50 rounded-xl" title="Invite Friends"><i className="fas fa-user-plus"></i></button>
                    <button onClick={leaveGroup} className="text-red-400 p-2 hover:bg-red-50 rounded-xl" title="Leave"><i className="fas fa-sign-out-alt"></i></button>
                  </>
                )}
                {isAdmin && !activeGroup.isSuspended && (
                  <button onClick={() => setShowSettingsModal(true)} className="text-gray-400 p-2 hover:bg-gray-100 rounded-xl" title="Manage Group"><i className="fas fa-cog"></i></button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/20">
              {activeGroup.isSuspended && (
                <div className="bg-white p-10 rounded-3xl border border-red-50 shadow-2xl shadow-red-50 text-center mb-10 mt-4 flex flex-col items-center animate-pop-in">
                  <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-2xl mb-4 shadow-inner">
                    <i className="fas fa-shield-alt"></i>
                  </div>
                  <h3 className="font-black text-xl uppercase tracking-widest text-gray-900">Community Suspended</h3>
                  <p className="text-sm font-medium max-w-xs text-gray-500 mt-2 mb-6">
                    This group has been restricted due to community guidelines. Please contact the administrator to resolve this.
                  </p>
                  <a 
                    href="https://www.facebook.com/nx.al.imran.s" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="bg-gray-900 text-white px-8 py-3 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:scale-105 transition-transform"
                  >
                    Contact Administrator
                  </a>
                </div>
              )}
              {messages.map((m, idx) => {
                const isMe = m.senderId === profile.uid;
                const senderProfile = senderProfiles[m.senderId];
                
                return (
                  <div key={idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center space-x-2 mb-1">
                       {!isMe && (
                         <img src={senderProfile?.profilePic || defaultAvatar(m.senderName)} className="w-5 h-5 rounded-md object-cover border" alt="" />
                       )}
                       <p className={`text-[9px] font-black ${isMe ? 'text-blue-600' : 'text-blue-600'}`}>
                         {senderProfile?.name || m.senderName}
                       </p>
                    </div>
                    <div className={`max-w-[80%] rounded-2xl p-3 shadow-sm ${isMe ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-gray-800 rounded-bl-none border border-gray-100'}`}>
                      {m.text && <p className="text-sm leading-relaxed">{m.text}</p>}
                      {m.imageUrl && <img src={m.imageUrl} className="mt-2 rounded-lg max-h-72 border border-black/5" alt="" />}
                      <p className="text-[8px] mt-1 text-right opacity-40 font-bold">{new Date(m.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={scrollRef}></div>
            </div>

            {!activeGroup.isSuspended && (
              <div className="p-4 border-t bg-white">
                <form onSubmit={handleSend} className="flex items-center space-x-3">
                  {!activeGroup.isGlobal && (
                    <label className="cursor-pointer p-2 text-blue-600 hover:bg-blue-50 rounded-xl">
                      <i className="fas fa-image text-xl"></i>
                      <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={uploading} />
                    </label>
                  )}
                  <input 
                    type="text" value={text} onChange={e => setText(e.target.value)}
                    placeholder={activeGroup.isGlobal ? "Global hub is text only..." : "Write something..."}
                    className="flex-1 bg-gray-100 rounded-2xl px-5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500/20 transition-all border border-transparent focus:border-blue-500"
                  />
                  <button type="submit" className="bg-blue-600 text-white w-12 h-10 rounded-2xl shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-blue-200">
                    {uploading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-paper-plane"></i>}
                  </button>
                </form>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 p-10 text-center">
             <i className="fas fa-comments text-7xl mb-6 opacity-10"></i>
             <p className="font-black text-xl text-gray-800 uppercase tracking-widest">Select Community</p>
             <p className="text-sm mt-2 max-w-xs font-medium">Choose a group from the sidebar to start chatting.</p>
          </div>
        )}
      </div>

      {showSettingsModal && activeGroup && (
        <div className="fixed inset-0 bg-black/70 z-[300] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl animate-pop-in">
            <div className="bg-gray-900 p-6 text-white flex justify-between items-center">
              <h3 className="text-xl font-black uppercase tracking-widest"><i className="fas fa-cogs mr-3 text-blue-400"></i> Settings</h3>
              <button onClick={() => setShowSettingsModal(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20"><i className="fas fa-times"></i></button>
            </div>
            
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
              <div className="flex items-center space-x-4 p-4 bg-gray-50 rounded-2xl border">
                 <div className="relative group cursor-pointer" onClick={() => settingsFileRef.current?.click()}>
                   <img src={activeGroup.image || defaultAvatar(activeGroup.name)} className="w-20 h-20 rounded-2xl object-cover border-2 border-white shadow-sm" />
                   <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all"><i className="fas fa-camera text-white"></i></div>
                   <input type="file" ref={settingsFileRef} className="hidden" onChange={handleSettingsImage} />
                 </div>
                 <div className="flex-1">
                   <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Display Name</label>
                   <input 
                     type="text" defaultValue={activeGroup.name} 
                     onBlur={e => updateDoc(doc(db, 'groups', activeGroup.id), { name: e.target.value })}
                     className="w-full bg-transparent font-black text-xl outline-none focus:text-blue-600"
                   />
                 </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-black text-gray-800 text-xs uppercase tracking-widest flex items-center"><i className="fas fa-lock mr-2 text-blue-500"></i> Rules</h4>
                <div className="bg-gray-50 p-4 rounded-2xl border flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <i className="fas fa-image text-blue-500"></i>
                    <div>
                      <p className="text-sm font-black">Images</p>
                      <p className="text-[10px] text-gray-500">Who can upload?</p>
                    </div>
                  </div>
                  <select 
                    defaultValue={activeGroup.settings?.whoCanSendImage || 'everyone'}
                    onChange={e => updateDoc(doc(db, 'groups', activeGroup.id), { 'settings.whoCanSendImage': e.target.value })}
                    className="border rounded-xl px-4 py-2 text-xs bg-white font-black uppercase tracking-widest shadow-sm outline-none"
                  >
                    <option value="everyone">Everyone</option>
                    <option value="admin">Admins</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="p-6 bg-gray-50 border-t">
              <button onClick={() => setShowSettingsModal(false)} className="w-full bg-gray-900 text-white py-4 rounded-2xl font-black uppercase tracking-widest">Done</button>
            </div>
          </div>
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 z-[300] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-8 shadow-2xl animate-pop-in">
            <h3 className="text-2xl font-black mb-6 uppercase tracking-widest text-gray-800">New Community</h3>
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Group Name</label>
                <input 
                  type="text" value={newGroupName} onChange={e => setNewGroupName(e.target.value)}
                  className="w-full border-2 rounded-2xl p-4 mt-2 outline-none focus:border-blue-500 transition-all font-bold"
                  placeholder="e.g. Gamers Guild..."
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button onClick={() => setShowCreateModal(false)} className="flex-1 py-4 font-black text-gray-400 uppercase tracking-widest">Cancel</button>
                <button onClick={createGroup} className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black shadow-lg shadow-blue-200 uppercase tracking-widest">Create</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAddMembersModal && (
        <div className="fixed inset-0 bg-black/70 z-[300] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl">
            <h3 className="text-xl font-black uppercase tracking-widest mb-6">Invite Friends</h3>
            <div className="max-h-80 overflow-y-auto space-y-2 pr-2">
              {friends.filter(f => !activeGroup?.members?.includes(f.uid)).map(f => (
                <div key={f.uid} className="flex items-center justify-between p-3 bg-gray-50 rounded-2xl border">
                  <div className="flex items-center space-x-3">
                    <img src={f.profilePic || defaultAvatar(f.name)} className="w-10 h-10 rounded-full border shadow-sm" />
                    <span className="text-sm font-bold truncate max-w-[120px]">{f.name}</span>
                  </div>
                  <button 
                    onClick={async () => {
                      await updateDoc(doc(db, 'groups', activeGroup!.id), { members: arrayUnion(f.uid) });
                    }} 
                    className="bg-blue-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase shadow-sm"
                  >Invite</button>
                </div>
              ))}
              {friends.filter(f => !activeGroup?.members?.includes(f.uid)).length === 0 && (
                <p className="text-center text-gray-400 text-xs py-10 italic">No more friends to invite.</p>
              )}
            </div>
            <button onClick={() => setShowAddMembersModal(false)} className="w-full mt-6 bg-gray-900 text-white py-3 rounded-2xl font-black uppercase tracking-widest">Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Groups;
