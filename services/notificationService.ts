
import { db } from '../firebase';
import { doc, getDoc, collection, addDoc } from 'firebase/firestore';

const DEFAULT_BOT_TOKEN = "8320400111:AAGV2yNnZxBrgLPZGNGx022QDrcnV11tDVQ";

export const createNotification = async (targetUserId: string, data: {
  fromId: string;
  fromName: string;
  fromPic?: string;
  type: 'friend_request' | 'like' | 'comment' | 'message';
  text: string;
  link: string;
}) => {
  try {
    // 1. Prepare data and sanitize to avoid 'undefined' values which Firestore doesn't support
    const notificationData = {
      fromId: data.fromId,
      fromName: data.fromName,
      fromPic: data.fromPic || null, // Convert undefined to null
      type: data.type,
      text: data.text,
      link: data.link,
      userId: targetUserId,
      isRead: false,
      createdAt: Date.now()
    };

    // Save In-App Notification
    await addDoc(collection(db, 'notifications'), notificationData);

    // 2. Fetch target user's Telegram Chat ID
    const targetSnap = await getDoc(doc(db, 'users', targetUserId));
    const targetData = targetSnap.data();
    const chatId = targetData?.telegramChatId;

    if (chatId) {
      const telegramText = `🔔 <b>New Notification!</b>\n\n${data.text}\n\n<a href="${window.location.origin}/#${data.link}">View on Social Connect</a>`;
      await sendTelegramNotification(chatId, telegramText);
    }
  } catch (error) {
    console.error('Notification creation failed:', error);
  }
};

export const sendTelegramNotification = async (chatId: string, message: string) => {
  try {
    const settingsDoc = await getDoc(doc(db, 'system', 'settings'));
    const token = settingsDoc.data()?.telegramBotToken || DEFAULT_BOT_TOKEN;
    
    if (!token || !chatId) return;

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'HTML'
      })
    });
  } catch (error) {
    console.error('Telegram API error:', error);
  }
};
