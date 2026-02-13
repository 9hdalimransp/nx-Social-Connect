
export interface UserProfile {
  uid: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  telegramChatId?: string;
  profilePic?: string;
  isVerified?: boolean;
  isAdmin?: boolean;
  lastUsernameChange?: number;
  lastDisplayNameChange?: number;
  socialLinks?: { platform: string; url: string }[];
  friends: string[];
  friendRequestsReceived: string[];
  friendRequestsSent: string[];
  telegramMsgCount: number;
  isBlocked?: boolean;
  verifyBadgeExpiry?: number;
  createdAt: number;
}

export interface Ad {
  id: string;
  title: string;
  imageUrl: string;
  targetUrl: string;
  expiryDate: number;
}

export interface Notification {
  id: string;
  userId: string;
  fromId: string;
  fromName: string;
  fromPic?: string;
  type: 'friend_request' | 'like' | 'comment' | 'message';
  text: string;
  link: string;
  isRead: boolean;
  createdAt: number;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPic?: string;
  authorIsVerified?: boolean;
  type: 'text' | 'styled' | 'image';
  content: string;
  background?: string;
  imageUrl?: string;
  likes: string[]; 
  comments: Comment[];
  createdAt: number;
  visibility: 'public' | 'friends';
}

export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName?: string;
  text?: string;
  imageUrl?: string;
  createdAt: number;
}

export interface Group {
  id: string;
  name: string;
  image?: string;
  creatorId: string;
  admins: string[];
  members: string[];
  isGlobal?: boolean;
  isSuspended?: boolean;
  settings: {
    onlyAdminsCanPost: boolean;
    imgBdApiKey?: string;
    whoCanSendImage: 'admin' | 'everyone';
  };
  createdAt: number;
}

export interface SystemSettings {
  telegramBotToken: string;
  imgbdApiKeys: string[];
  sponsoredAds: Ad[];
}
