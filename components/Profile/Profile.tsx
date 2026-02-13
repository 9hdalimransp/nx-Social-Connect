
import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { collection, query, where, getDocs, doc, updateDoc, onSnapshot } from 'firebase/firestore';
import { updateEmail, updatePassword } from '@firebase/auth';
import { auth, db } from '../../firebase';
import { UserProfile, Post } from '../../types';
import { VerifyBadge } from '../../constants';
import { uploadToImgBD } from '../../services/imageService';
import PostCard from '../Feed/PostCard';

interface Props {
  currentUser: UserProfile;
}

const Profile: React.FC<Props> = ({ currentUser }) => {
  const { username } = useParams<{ username: string }>();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  
  // Edit Profile States
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newTelegramId, setNewTelegramId] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  // Social Link Modal States
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState('facebook');
  const [linkUrl, setLinkUrl] = useState('');
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isOwnProfile = currentUser.username === username;

  useEffect(() => {
    let unsubPosts: () => void;
    let unsubProfile: () => void;

    const fetchProfile = async () => {
      setLoading(true);
      const q = query(collection(db, 'users'), where('username', '==', username));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        const userDoc = snap.docs[0];
        
        unsubProfile = onSnapshot(doc(db, 'users', userDoc.id), (d) => {
          if (d.exists()) {
            const userData = d.data() as UserProfile;
            setProfile(userData);
            setNewName(userData.name);
            setNewUsername(userData.username);
            setNewEmail(userData.email);
            setNewPhone(userData.phone);
            setNewTelegramId(userData.telegramChatId || '');
          }
        });

        const postsQ = query(collection(db, 'posts'), where('authorId', '==', userDoc.id));
        unsubPosts = onSnapshot(postsQ, (s) => {
          const fetchedPosts = s.docs.map(d => ({ id: d.id, ...d.data() } as Post));
          setPosts(fetchedPosts.sort((a, b) => b.createdAt - a.createdAt));
        });
      }
      setLoading(false);
    };
    fetchProfile();
    return () => {
      unsubPosts?.();
      unsubProfile?.();
    };
  }, [username]);

  const stats = {
    posts: posts.length,
    friends: profile?.friends?.length || 0,
    likes: posts.reduce((sum, p) => sum + (p.likes?.length || 0), 0),
    comments: posts.reduce((sum, p) => sum + (p.comments?.length || 0), 0)
  };

  const handleUpdateProfile = async () => {
    if (!profile) return;
    const now = Date.now();
    const fourteenDays = 14 * 24 * 60 * 60 * 1000;
    const updateData: any = {};

    if (newName !== profile.name) {
      if (now - (profile.lastDisplayNameChange || 0) < fourteenDays && !currentUser.isAdmin) {
        return alert('Name change available every 14 days.');
      }
      updateData.name = newName;
      updateData.lastDisplayNameChange = now;
    }

    if (newUsername !== profile.username) {
      if (now - (profile.lastUsernameChange || 0) < fourteenDays && !currentUser.isAdmin) {
        return alert('Username change available every 14 days.');
      }
      const uCheck = await getDocs(query(collection(db, 'users'), where('username', '==', newUsername.toLowerCase())));
      if (!uCheck.empty && newUsername.toLowerCase() !== profile.username) {
        return alert('Username taken.');
      }
      updateData.username = newUsername.toLowerCase().replace(/\s/g, '');
      updateData.lastUsernameChange = now;
    }

    try {
      if (newEmail !== profile.email) { 
        await updateEmail(auth.currentUser!, newEmail); 
        updateData.email = newEmail; 
      }
      if (newPassword) { 
        await updatePassword(auth.currentUser!, newPassword); 
      }
      updateData.phone = newPhone;
      updateData.telegramChatId = newTelegramId;
      await updateDoc(doc(db, 'users', profile.uid), updateData);
      alert('Profile updated successfully!');
      setEditing(false);
      setNewPassword(''); // Clear password field after success
    } catch (err: any) { alert(err.message); }
  };

  const handleProfilePicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadingImg(true);
    const url = await uploadToImgBD(file);
    if (url) {
      await updateDoc(doc(db, 'users', profile.uid), { profilePic: url });
      alert('Profile picture updated!');
    }
    setUploadingImg(false);
  };

  const handleAddSocialLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !linkUrl.trim()) return;

    let newLinks = [...(profile.socialLinks || [])];
    const existingIndex = newLinks.findIndex(l => l.platform === selectedPlatform);
    
    if (existingIndex > -1) {
      newLinks[existingIndex].url = linkUrl;
    } else {
      newLinks.push({ platform: selectedPlatform, url: linkUrl });
    }

    await updateDoc(doc(db, 'users', profile.uid), { socialLinks: newLinks });
    setLinkUrl('');
    setShowSocialModal(false);
  };

  const removeSocialLink = async (platform: string) => {
    if (!profile || !window.confirm(`Remove ${platform} link?`)) return;
    const newLinks = (profile.socialLinks || []).filter(l => l.platform !== platform);
    await updateDoc(doc(db, 'users', profile.uid), { socialLinks: newLinks });
  };

  if (loading) return <div className="text-center p-20"><i className="fas fa-circle-notch fa-spin text-blue-600 text-4xl"></i></div>;
  if (!profile) return <div className="text-center p-20 font-bold">User Not Found</div>;

  const defaultAvatar = `https://ui-avatars.com/api/?name=${profile.name}&background=random`;

  return (
    <div className="max-w-5xl mx-auto pb-20">
      {/* Cover and Profile Header */}
      <div className="bg-white rounded-b-3xl shadow-sm border overflow-hidden">
        <div className="h-48 md:h-80 bg-gradient-to-r from-blue-400 to-blue-700 relative"></div>
        <div className="px-6 pb-6 relative">
          <div className="absolute -top-16 left-6 md:-top-24 md:left-10">
            <div className="relative group">
              <img 
                src={profile.profilePic || defaultAvatar} 
                className="w-32 h-32 md:w-44 md:h-44 rounded-full border-4 border-white object-cover shadow-xl bg-gray-100" 
                alt={profile.name}
              />
              {isOwnProfile && (
                <button 
                  onClick={() => fileInputRef.current?.click()} 
                  className="absolute bottom-2 right-2 bg-gray-200 w-10 h-10 rounded-full flex items-center justify-center text-gray-700 hover:bg-gray-300 transition-colors border-2 border-white shadow-sm"
                >
                  <i className="fas fa-camera"></i>
                </button>
              )}
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleProfilePicUpload} />
            </div>
          </div>
          
          <div className="pt-20 md:pt-4 ml-0 md:ml-60">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-3xl font-extrabold flex items-center text-gray-900">
                  {profile.name} {profile.isVerified && <VerifyBadge />}
                </h1>
                <p className="text-gray-500 font-bold text-sm mb-2">@{profile.username}</p>
                <div className="flex items-center space-x-4 mt-2">
                  <span className="text-sm text-gray-600"><b>{stats.friends}</b> Friends</span>
                  <span className="text-sm text-gray-600"><b>{stats.posts}</b> Posts</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {isOwnProfile && (
                  <>
                    {!profile.isVerified && (
                      <a 
                        href="https://www.facebook.com/nx.al.imran.s" 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-blue-700 transition-all flex items-center shadow-lg shadow-blue-100"
                      >
                        <i className="fas fa-certificate mr-2"></i> Get Verified
                      </a>
                    )}
                    <button 
                      onClick={() => setEditing(!editing)} 
                      className="bg-gray-100 text-gray-800 px-6 py-2 rounded-xl font-bold hover:bg-gray-200 transition-all flex items-center border"
                    >
                      <i className={`fas ${editing ? 'fa-times' : 'fa-edit'} mr-2`}></i> {editing ? 'Cancel' : 'Edit Profile'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mt-6 px-4">
        {/* Intro Sidebar */}
        <div className="md:col-span-5 space-y-6">
          <div className="bg-white p-6 rounded-2xl shadow-sm border">
            <h3 className="font-extrabold text-xl mb-4 text-gray-800">Intro</h3>
            <div className="space-y-4">
               <div className="flex items-center text-gray-700 text-sm font-medium">
                 <i className="fas fa-thumbs-up w-8 text-blue-500 text-lg"></i> 
                 <span>Total Likes Received: <b>{stats.likes}</b></span>
               </div>
               <div className="flex items-center text-gray-700 text-sm font-medium">
                 <i className="fas fa-comment-dots w-8 text-green-500 text-lg"></i> 
                 <span>Total Comments: <b>{stats.comments}</b></span>
               </div>
               <div className="flex items-center text-gray-700 text-sm font-medium">
                 <i className="fas fa-envelope w-8 text-red-400 text-lg"></i> 
                 <span className="truncate">{profile.email}</span>
               </div>
               <div className="flex items-center text-gray-700 text-sm font-medium">
                 <i className="fab fa-telegram w-8 text-blue-400 text-lg"></i> 
                 <span>Telegram ID: <b>{profile.telegramChatId || 'Not set'}</b></span>
               </div>
               
               <div className="pt-4 border-t">
                 <div className="flex justify-between items-center mb-4">
                    <h4 className="text-sm font-bold text-gray-800">Social Media Links</h4>
                    {isOwnProfile && (
                      <button onClick={() => setShowSocialModal(true)} className="text-blue-600 text-xs font-bold hover:underline">
                        + Add Link
                      </button>
                    )}
                 </div>
                 <div className="space-y-3">
                    {profile.socialLinks && profile.socialLinks.length > 0 ? (
                      profile.socialLinks.map((link, idx) => (
                        <div key={idx} className="flex items-center justify-between group">
                          <a 
                            href={link.url.startsWith('http') ? link.url : `https://${link.url}`} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="flex items-center space-x-3 text-sm font-medium text-blue-600 hover:underline"
                          >
                            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                              <i className={`fab fa-${link.platform === 'website' ? 'globe' : link.platform}`}></i>
                            </div>
                            <span className="capitalize">{link.platform}</span>
                          </a>
                          {isOwnProfile && (
                            <button onClick={() => removeSocialLink(link.platform)} className="opacity-0 group-hover:opacity-100 text-red-500 text-xs transition-opacity">
                              <i className="fas fa-trash"></i>
                            </button>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-gray-400 italic">No social links added.</p>
                    )}
                 </div>
               </div>
            </div>
          </div>
        </div>

        {/* Feed or Edit Section */}
        <div className="md:col-span-7 space-y-4">
          {editing ? (
            <div className="bg-white p-8 rounded-3xl border shadow-lg space-y-6 animate-pop-in">
               <h3 className="text-2xl font-black border-b pb-4 text-gray-800">Update Profile Information</h3>
               <div className="space-y-4">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div className="space-y-1">
                     <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Display Name</label>
                     <input 
                       value={newName} 
                       onChange={e => setNewName(e.target.value)} 
                       placeholder="Full Name"
                       className="w-full border rounded-xl p-3 outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50 text-sm font-bold" 
                     />
                   </div>
                   <div className="space-y-1">
                     <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Username</label>
                     <input 
                       value={newUsername} 
                       onChange={e => setNewUsername(e.target.value)} 
                       placeholder="username"
                       className="w-full border rounded-xl p-3 outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50 text-sm font-bold" 
                     />
                   </div>
                 </div>
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Email Address</label>
                      <input 
                        value={newEmail} 
                        onChange={e => setNewEmail(e.target.value)} 
                        placeholder="email@example.com"
                        className="w-full border rounded-xl p-3 outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50 text-sm font-bold" 
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Telegram Chat ID</label>
                      <input 
                        value={newTelegramId} 
                        onChange={e => setNewTelegramId(e.target.value)} 
                        placeholder="12345678"
                        className="w-full border rounded-xl p-3 outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50 font-mono text-sm" 
                      />
                    </div>
                 </div>
                 <div className="space-y-1">
                   <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Phone Number</label>
                   <input 
                     value={newPhone} 
                     onChange={e => setNewPhone(e.target.value)} 
                     placeholder="0123456789"
                     className="w-full border rounded-xl p-3 outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50 text-sm font-bold" 
                   />
                 </div>
                 <div className="space-y-1 pt-2 border-t">
                   <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-blue-600">Change Password</label>
                   <input 
                     type="password" 
                     value={newPassword} 
                     onChange={e => setNewPassword(e.target.value)} 
                     placeholder="New Password (min 6 chars)"
                     className="w-full border rounded-xl p-3 outline-none focus:ring-1 focus:ring-blue-500 bg-gray-50 text-sm" 
                   />
                 </div>
                 <div className="flex gap-4 pt-4">
                   <button onClick={() => setEditing(false)} className="flex-1 py-3 bg-gray-100 rounded-xl font-bold text-gray-600 hover:bg-gray-200 transition-all border">Cancel</button>
                   <button onClick={handleUpdateProfile} className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all">Save Changes</button>
                 </div>
               </div>
            </div>
          ) : (
            <>
              {posts.length > 0 ? (
                posts.map(post => <PostCard key={post.id} post={post} currentUser={profile} />)
              ) : (
                <div className="bg-white p-10 rounded-2xl border text-center text-gray-500 italic shadow-sm">
                  No posts yet.
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Social Link Modal */}
      {showSocialModal && (
        <div className="fixed inset-0 bg-black/60 z-[300] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl animate-pop-in">
            <h3 className="text-xl font-black uppercase tracking-widest mb-6 text-gray-800">Add Social Link</h3>
            <form onSubmit={handleAddSocialLink} className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Platform</label>
                <select 
                  value={selectedPlatform} 
                  onChange={e => setSelectedPlatform(e.target.value)}
                  className="w-full mt-2 border rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 font-bold"
                >
                  <option value="facebook">Facebook</option>
                  <option value="instagram">Instagram</option>
                  <option value="twitter">Twitter</option>
                  <option value="youtube">YouTube</option>
                  <option value="website">Website</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Profile/Website URL</label>
                <input 
                  type="text" 
                  value={linkUrl} 
                  onChange={e => setLinkUrl(e.target.value)} 
                  placeholder="https://..."
                  required
                  className="w-full mt-2 border rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50 text-sm"
                />
              </div>
              <div className="flex gap-4 pt-4">
                <button type="button" onClick={() => setShowSocialModal(false)} className="flex-1 py-3 font-bold text-gray-500 hover:bg-gray-100 rounded-xl transition-colors">Cancel</button>
                <button type="submit" className="flex-1 py-3 bg-blue-600 text-white rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all">Save Link</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
