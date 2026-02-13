
import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { UserProfile } from '../../types';

interface Props {
  profile: UserProfile | null;
}

const TelegramSetup: React.FC<Props> = ({ profile }) => {
  const [chatId, setChatId] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!profile || !chatId) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        telegramChatId: chatId
      });
      window.location.href = '/';
    } catch (e) {
      alert('Error updating profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-white z-[9999] flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        <div className="text-blue-600 text-6xl mb-6">
          <i className="fab fa-telegram"></i>
        </div>
        <h2 className="text-2xl font-bold mb-4">Complete Your Setup</h2>
        <p className="text-gray-600 mb-6">
          To receive real-time notifications for friend requests and messages, you need to connect your Telegram account.
        </p>

        <div className="bg-blue-50 p-4 rounded-lg text-left mb-6 space-y-3">
          <p className="font-semibold text-blue-800">Instructions:</p>
          <ol className="list-decimal ml-5 text-sm space-y-2 text-blue-900">
            <li>Open <a href="https://t.me/Magic_Ai_Admin_bot" target="_blank" className="font-bold underline">Magic AI Bot</a> and click <b>START</b>.</li>
            <li>Send the command <code className="bg-white px-1 rounded">/myid</code> to the bot.</li>
            <li>Copy the ID number the bot sends back and paste it below.</li>
          </ol>
        </div>

        <input 
          type="text" 
          placeholder="Enter your Telegram Chat ID" 
          value={chatId}
          onChange={(e) => setChatId(e.target.value)}
          className="w-full border-2 border-blue-100 rounded-lg p-3 text-center text-xl font-mono focus:border-blue-500 outline-none mb-4"
        />

        <button 
          onClick={handleSave}
          disabled={!chatId || loading}
          className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold shadow-lg disabled:bg-gray-300"
        >
          {loading ? 'Connecting...' : 'Connect Telegram & Enter'}
        </button>
      </div>
    </div>
  );
};

export default TelegramSetup;
