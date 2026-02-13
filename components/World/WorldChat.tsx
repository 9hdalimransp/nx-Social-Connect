
import React, { useState, useEffect, useRef } from 'react';
import { collection, query, onSnapshot, addDoc, doc, orderBy, limit } from 'firebase/firestore';
import { db } from '../../firebase';
import { UserProfile, ChatMessage, Group } from '../../types';
import { VerifyBadge } from '../../constants';

interface Props {
  profile: UserProfile;
}

const WorldChat: React.FC<Props> = ({ profile }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState('');
  const [isSuspended, setIsSuspended] = useState(false);
  const [senderProfiles, setSenderProfiles] = useState<Record<string, UserProfile>>({});
  const scrollRef = useRef<HTMLDivElement>(null);

  // Listen to Global Group status for suspension
  useEffect(() => {
    const unsubGroup = onSnapshot(doc(db, 'groups', 'global_chat'), (snap) => {
      if (snap.exists()) {
        setIsSuspended(snap.data().isSuspended || false);
      }
    });
    return () => unsubGroup();
  }, []);

  // Listen to Global Messages
  useEffect(() => {
    const q = query(
      collection(db, 'groups', 'global_chat', 'messages'), 
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsubMsgs = onSnapshot(q, (snap) => {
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
    return () => unsubMsgs();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isSuspended) return;

    await addDoc(collection(db, 'groups', 'global_chat', 'messages'), {
      senderId: profile.uid,
      senderName: profile.name,
      text: text.trim(),
      createdAt: Date.now()
    });
    setText('');
  };

  const defaultAvatar = (name?: string) => `https://ui-avatars.com/api/?name=${name || 'User'}&background=random`;

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-6rem)] flex flex-col bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
      {/* Header */}
      <div className="p-4 border-b bg-white flex items-center space-x-4">
        <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white text-xl shadow-lg shadow-blue-100">
          <i className="fas fa-globe-americas"></i>
        </div>
        <div>
          <h2 className="font-black text-lg uppercase tracking-tighter flex items-center">
            World Chat Room
            {isSuspended && <span className="ml-2 text-[8px] bg-red-600 text-white px-2 py-0.5 rounded-full uppercase tracking-widest font-black">Suspended</span>}
          </h2>
          <p className="text-[10px] text-blue-500 font-bold uppercase tracking-widest">Global Interaction Hub</p>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/30">
        {isSuspended ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-10">
            <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center text-3xl mb-4 shadow-xl shadow-red-50 animate-bounce">
              <i className="fas fa-lock"></i>
            </div>
            <h3 className="text-xl font-black text-gray-900 uppercase tracking-widest mb-2">Room Restricted</h3>
            <p className="text-sm text-gray-500 font-medium max-w-xs mb-8">This public space is currently restricted. Please contact the admin for more details.</p>
            <a href="https://www.facebook.com/nx.al.imran.s" target="_blank" className="bg-blue-600 text-white px-8 py-3 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl">Support</a>
          </div>
        ) : (
          <>
            <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 text-center mb-6">
              <p className="text-[10px] font-black uppercase text-blue-600 tracking-widest">Notice</p>
              <p className="text-xs text-blue-800 font-medium mt-1">Everyone can see your messages here. Be respectful.</p>
            </div>
            {messages.map((m, idx) => {
              const isMe = m.senderId === profile.uid;
              const sender = senderProfiles[m.senderId];
              
              return (
                <div key={idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <div className="flex items-center space-x-2 mb-1 px-1">
                    {!isMe && (
                      <img src={sender?.profilePic || defaultAvatar(m.senderName)} className="w-5 h-5 rounded-md object-cover border" />
                    )}
                    <span className="text-[9px] font-black text-gray-400">
                      {sender?.name || m.senderName} {sender?.isVerified && <VerifyBadge />}
                    </span>
                  </div>
                  <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl shadow-sm text-sm ${isMe ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'}`}>
                    <p className="leading-relaxed font-medium">{m.text}</p>
                    <p className={`text-[8px] mt-1 text-right font-bold ${isMe ? 'text-blue-100' : 'text-gray-300'}`}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={scrollRef}></div>
          </>
        )}
      </div>

      {/* Input Area */}
      {!isSuspended && (
        <div className="p-4 border-t bg-white">
          <form onSubmit={handleSend} className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400">
               <i className="fas fa-font"></i>
            </div>
            <input 
              type="text" value={text} onChange={e => setText(e.target.value)}
              placeholder="Say something to the world..."
              className="flex-1 bg-gray-50 border border-transparent focus:border-blue-500 rounded-2xl px-5 py-3 text-sm outline-none transition-all font-medium"
            />
            <button type="submit" className="bg-blue-600 text-white w-12 h-12 rounded-2xl shadow-lg shadow-blue-100 flex items-center justify-center hover:scale-105 active:scale-95 transition-all">
              <i className="fas fa-paper-plane"></i>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default WorldChat;
