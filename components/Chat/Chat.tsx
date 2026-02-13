
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, orderBy, onSnapshot, addDoc, doc, getDoc, where, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { UserProfile, ChatMessage } from '../../types';
import { uploadToImgBD } from '../../services/imageService';
import { sendTelegramNotification } from '../../services/notificationService';
import { VerifyBadge } from '../../constants';

interface Props {
  profile: UserProfile;
}

const Chat: React.FC<Props> = ({ profile }) => {
  const { targetId } = useParams<{ targetId: string }>();
  const navigate = useNavigate();
  const [targetUser, setTargetUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [friendProfiles, setFriendProfiles] = useState<Record<string, UserProfile>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  // Real-time listener for friends list to ensure profile pics are always fresh
  useEffect(() => {
    const friendIds = profile.friends || [];
    if (friendIds.length === 0) {
      setFriends([]);
      return;
    }
    
    // Listen to the specific users who are friends to get real-time profile data
    const q = query(collection(db, 'users'), where('uid', 'in', friendIds));
    const unsub = onSnapshot(q, (snap) => {
      const fetchedFriends = snap.docs.map(d => d.data() as UserProfile);
      setFriends(fetchedFriends);
      
      // Also update the mapping for quick lookup
      const mapping: Record<string, UserProfile> = {};
      fetchedFriends.forEach(f => mapping[f.uid] = f);
      setFriendProfiles(mapping);
    });
    return () => unsub();
  }, [profile.friends]);

  // Real-time listener for the active target user
  useEffect(() => {
    if (!targetId) return;

    const unsubTarget = onSnapshot(doc(db, 'users', targetId), (d) => {
      if (d.exists()) {
        setTargetUser(d.data() as UserProfile);
      }
    });

    const chatId = [profile.uid, targetId].sort().join('_');
    const q = query(collection(db, 'chats', chatId, 'messages'), orderBy('createdAt', 'asc'));
    const unsubMessages = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map(d => ({ id: d.id, ...d.data() } as ChatMessage)));
      setTimeout(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });

    return () => {
      unsubTarget();
      unsubMessages();
    };
  }, [targetId, profile.uid]);

  const handleSend = async (e?: React.FormEvent, imageUrl?: string) => {
    e?.preventDefault();
    if (!targetId || (!text.trim() && !imageUrl)) return;

    const chatId = [profile.uid, targetId].sort().join('_');
    const msgData = {
      senderId: profile.uid,
      text: text.trim() || null,
      imageUrl: imageUrl || null,
      createdAt: Date.now()
    };

    await addDoc(collection(db, 'chats', chatId, 'messages'), msgData);
    
    if (targetUser?.telegramChatId) {
      const alertMsg = `📩 <b>New Message from ${profile.name}</b>\n\n${text.trim() || '[Image]'}\n\n<i>Reply on Social Connect!</i>`;
      sendTelegramNotification(targetUser.telegramChatId, alertMsg);
    }

    setText('');
  };

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploading(true);
      const url = await uploadToImgBD(file);
      if (url) await handleSend(undefined, url);
      setUploading(false);
    }
  };

  const defaultAvatar = (name: string) => `https://ui-avatars.com/api/?name=${name || 'User'}&background=random`;

  return (
    <div className="flex h-[calc(100vh-6rem)] bg-white rounded-3xl shadow-xl overflow-hidden border">
      {/* Sidebar - Friends List */}
      <div className="w-20 md:w-80 border-r flex flex-col bg-gray-50/50">
        <div className="p-5 font-black text-xl border-b bg-white hidden md:block uppercase tracking-tighter">Messenger</div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {friends.map(f => (
            <div 
              key={f.uid}
              onClick={() => navigate(`/messages/${f.uid}`)}
              className={`flex items-center space-x-3 p-3 cursor-pointer rounded-2xl transition-all ${targetId === f.uid ? 'bg-blue-600 text-white shadow-lg' : 'hover:bg-white'}`}
            >
              <div className="relative shrink-0">
                <img src={f.profilePic || defaultAvatar(f.name)} className="w-12 h-12 rounded-2xl object-cover border-2 border-white shadow-sm" alt="" />
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 border-2 border-white rounded-full"></div>
              </div>
              <div className="hidden md:block flex-1 truncate">
                <p className="font-bold text-sm truncate">{f.name}</p>
                <p className={`text-[10px] font-medium ${targetId === f.uid ? 'text-blue-100' : 'text-gray-400'}`}>Active now</p>
              </div>
            </div>
          ))}
          {friends.length === 0 && <p className="text-[10px] text-gray-400 text-center mt-10 p-4 font-bold uppercase">No friends to chat with.</p>}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col bg-white">
        {targetUser ? (
          <>
            <div className="p-3 border-b flex items-center justify-between shadow-sm z-10 bg-white">
              <div className="flex items-center space-x-3 cursor-pointer" onClick={() => navigate(`/profile/${targetUser.username}`)}>
                <img src={targetUser.profilePic || defaultAvatar(targetUser.name)} className="w-10 h-10 rounded-xl object-cover border shadow-sm" alt="" />
                <div>
                  <p className="font-black text-sm flex items-center">{targetUser.name} {targetUser.isVerified && <VerifyBadge />}</p>
                  <p className="text-[10px] text-green-500 font-black uppercase tracking-widest">Online</p>
                </div>
              </div>
              <div className="flex space-x-3 text-gray-400">
                <button className="w-9 h-9 rounded-xl hover:bg-gray-100 flex items-center justify-center transition-colors"><i className="fas fa-phone"></i></button>
                <button className="w-9 h-9 rounded-xl hover:bg-gray-100 flex items-center justify-center transition-colors"><i className="fas fa-video"></i></button>
                <button className="w-9 h-9 rounded-xl hover:bg-gray-100 flex items-center justify-center transition-colors"><i className="fas fa-info-circle"></i></button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/20">
              {messages.map((m, idx) => {
                const isMe = m.senderId === profile.uid;
                const senderProfile = isMe ? profile : targetUser;
                
                return (
                  <div key={idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'} items-end space-x-2`}>
                    {!isMe && (
                      <img src={senderProfile.profilePic || defaultAvatar(senderProfile.name)} className="w-7 h-7 rounded-lg object-cover border mb-1" alt="" />
                    )}
                    <div className={`max-w-[75%] rounded-2xl p-3 shadow-sm ${isMe ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white text-gray-800 rounded-bl-none border border-gray-100'}`}>
                      {m.text && <p className="text-sm whitespace-pre-wrap leading-relaxed">{m.text}</p>}
                      {m.imageUrl && <img src={m.imageUrl} className="mt-2 rounded-lg max-h-80 border border-black/5" alt="" />}
                      <p className={`text-[8px] mt-1 text-right font-bold ${isMe ? 'text-blue-100' : 'text-gray-300'}`}>
                        {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={scrollRef}></div>
            </div>

            <div className="p-4 border-t bg-white">
              <form onSubmit={handleSend} className="flex items-center space-x-3">
                <label className="cursor-pointer text-blue-600 hover:bg-blue-50 w-10 h-10 flex items-center justify-center rounded-xl transition-colors">
                  <i className="fas fa-image text-xl"></i>
                  <input type="file" className="hidden" accept="image/*" onChange={handleImage} disabled={uploading} />
                </label>
                <input 
                  type="text" value={text} onChange={e => setText(e.target.value)}
                  placeholder="Aa"
                  className="flex-1 bg-gray-100 rounded-2xl px-5 py-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all text-sm border border-transparent focus:border-blue-500"
                />
                <button type="submit" className="bg-blue-600 text-white w-10 h-10 rounded-2xl shadow-lg shadow-blue-200 flex items-center justify-center hover:scale-105 active:scale-95 transition-all">
                  {uploading ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-paper-plane"></i>}
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-300 p-10 text-center">
            <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center text-4xl mb-6 shadow-inner">
              <i className="fas fa-comments opacity-20"></i>
            </div>
            <p className="text-xl font-black text-gray-800 uppercase tracking-widest">Select a Chat</p>
            <p className="text-sm text-gray-400 mt-2 max-w-xs font-medium">Choose a friend from the sidebar to start a real-time conversation.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Chat;
