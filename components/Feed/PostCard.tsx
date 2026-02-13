
import React, { useState, useEffect } from 'react';
import { doc, updateDoc, arrayUnion, arrayRemove, deleteDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase';
import { Post, UserProfile, Comment } from '../../types';
import { VerifyBadge } from '../../constants';
import { Link } from 'react-router-dom';
import { createNotification } from '../../services/notificationService';

interface Props {
  post: Post;
  currentUser?: UserProfile;
}

const PostCard: React.FC<Props> = ({ post, currentUser }) => {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [authorProfile, setAuthorProfile] = useState<UserProfile | null>(null);
  const [commentProfiles, setCommentProfiles] = useState<Record<string, UserProfile>>({});

  // Real-time listener for author status
  useEffect(() => {
    if (!post.authorId) return;
    const unsub = onSnapshot(doc(db, 'users', post.authorId), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setAuthorProfile({ ...data, uid: snap.id });
      }
    });
    return () => unsub();
  }, [post.authorId]);

  // Handle real-time profile fetching for commenters
  useEffect(() => {
    if (showComments && post.comments?.length > 0) {
      const unsubscribers: (() => void)[] = [];
      post.comments.forEach((c: Comment) => {
        if (!commentProfiles[c.authorId]) {
          const unsub = onSnapshot(doc(db, 'users', c.authorId), (snap) => {
            if (snap.exists()) {
              setCommentProfiles(prev => ({ ...prev, [c.authorId]: { ...snap.data(), uid: snap.id } as UserProfile }));
            }
          });
          unsubscribers.push(unsub);
        }
      });
      return () => unsubscribers.forEach(u => u());
    }
  }, [showComments, post.comments]);

  const getYouTubeId = (text: string) => {
    if (!text) return null;
    const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})(?:\S+)?/i;
    const match = text.match(regex);
    return (match && match[1]) ? match[1] : null;
  };

  const renderTextWithLinks = (text: string) => {
    if (!text) return '';
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return text.split(urlRegex).map((part, i) => {
      if (part.match(urlRegex)) {
        return (
          <a 
            key={i} 
            href={part} 
            target="_blank" 
            rel="noopener noreferrer" 
            className="text-[#1877F2] font-semibold hover:underline break-all"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return part;
    });
  };

  const handleLike = async () => {
    if (!currentUser) return;
    const postRef = doc(db, 'posts', post.id);
    const isLiked = (post.likes || []).includes(currentUser.uid);
    if (isLiked) {
      await updateDoc(postRef, { likes: arrayRemove(currentUser.uid) });
    } else {
      await updateDoc(postRef, { likes: arrayUnion(currentUser.uid) });
      if (post.authorId !== currentUser.uid) {
        createNotification(post.authorId, {
          fromId: currentUser.uid,
          fromName: currentUser.name,
          fromPic: currentUser.profilePic,
          type: 'like',
          text: `liked your post: "${post.content.substring(0, 20)}..."`,
          link: `/post/${post.id}`
        });
      }
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !commentText.trim()) return;
    const postRef = doc(db, 'posts', post.id);
    const newComment = {
      id: Date.now().toString(),
      authorId: currentUser.uid,
      authorName: currentUser.name,
      text: commentText,
      createdAt: Date.now()
    };
    await updateDoc(postRef, { comments: arrayUnion(newComment) });
    
    if (post.authorId !== currentUser.uid) {
      createNotification(post.authorId, {
        fromId: currentUser.uid,
        fromName: currentUser.name,
        fromPic: currentUser.profilePic,
        type: 'comment',
        text: `commented on your post: "${commentText.substring(0, 20)}..."`,
        link: `/post/${post.id}`
      });
    }
    setCommentText('');
  };

  const handleDelete = async () => {
    if (!post.id) {
      alert('ভুল: পোস্ট আইডি পাওয়া যায়নি।');
      return;
    }

    if (!currentUser) {
      alert('ডিলিট করার জন্য আপনার লগইন থাকা প্রয়োজন।');
      return;
    }

    if (!window.confirm('আপনি কি নিশ্চিত যে এই পোস্টটি ডিলিট করতে চান? এটি আর ফিরিয়ে আনা যাবে না।')) return;
    
    setIsDeleting(true);
    try {
      setShowMenu(false);
      const postRef = doc(db, 'posts', post.id);
      await deleteDoc(postRef);
      // Firebase triggers Home.tsx onSnapshot to update UI
      alert('পোস্টটি সফলভাবে ডিলিট করা হয়েছে।');
    } catch (error: any) {
      console.error("Delete failed:", error);
      if (error.code === 'permission-denied') {
        alert('আপনার এই পোস্টটি ডিলিট করার অনুমতি নেই। সম্ভবত আপনি পোস্টের মালিক নন অথবা ডাটাবেস রুলস সমস্যা।');
      } else {
        alert(`পোস্ট ডিলিট করতে সমস্যা হয়েছে: ${error.message}`);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleUpdate = async () => {
    try {
      await updateDoc(doc(db, 'posts', post.id), { content: editContent });
      setIsEditing(false);
    } catch (error: any) {
      alert(`আপডেট করতে সমস্যা হয়েছে: ${error.message}`);
    }
  };

  const handleShare = () => {
    const url = `${window.location.origin}/#/post/${post.id}`;
    navigator.clipboard.writeText(url);
    alert('শেয়ার লিঙ্ক কপি করা হয়েছে!');
  };

  const defaultAvatar = (name: string) => `https://ui-avatars.com/api/?name=${name}&background=random`;

  const isLiked = currentUser && (post.likes || []).includes(currentUser.uid);
  const isAuthor = currentUser?.uid === post.authorId;
  const isAdmin = currentUser?.isAdmin || currentUser?.email === 'admin@nxalimrans.com';
  const canModify = isAuthor || isAdmin;
  const isVerified = authorProfile?.isVerified === true;
  const youtubeId = getYouTubeId(post.content);

  return (
    <div className="bg-white rounded-lg shadow-sm mb-4 border border-gray-100 overflow-hidden animate-pop-in">
      {/* Post Header */}
      <div className="p-4 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Link to={`/profile/${authorProfile?.username || post.authorUsername}`}>
            <img src={authorProfile?.profilePic || post.authorPic || defaultAvatar(post.authorName)} className="w-10 h-10 rounded-full object-cover border shadow-sm" alt="" />
          </Link>
          <div>
            <Link to={`/profile/${authorProfile?.username || post.authorUsername}`} className="font-bold flex items-center hover:underline text-sm text-gray-900">
              {authorProfile?.name || post.authorName}
              {isVerified && <VerifyBadge />}
            </Link>
            <p className="text-gray-400 text-[10px] font-medium">{new Date(post.createdAt).toLocaleString()}</p>
          </div>
        </div>
        
        <div className="relative">
          <button 
            onClick={() => !isDeleting && setShowMenu(!showMenu)} 
            disabled={isDeleting}
            className="text-gray-400 hover:bg-gray-100 w-8 h-8 rounded-full transition-colors flex items-center justify-center disabled:opacity-50"
          >
            {isDeleting ? <i className="fas fa-spinner fa-spin"></i> : <i className="fas fa-ellipsis-h"></i>}
          </button>
          {showMenu && (
            <div className="absolute right-0 mt-2 w-48 bg-white border rounded-xl shadow-xl z-20 py-2 border-gray-100">
              {canModify && (
                <>
                  {isAuthor && (
                    <button onClick={() => { setIsEditing(true); setShowMenu(false); }} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center text-gray-700">
                      <i className="fas fa-edit mr-3 text-blue-500"></i> Edit Post
                    </button>
                  )}
                  <button onClick={handleDelete} className="w-full text-left px-4 py-2 text-sm hover:bg-red-50 text-red-600 flex items-center">
                    <i className="fas fa-trash-alt mr-3"></i> Delete Post
                  </button>
                  <hr className="my-1 border-gray-100" />
                </>
              )}
              <button onClick={() => { handleShare(); setShowMenu(false); }} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center text-gray-700">
                <i className="fas fa-share mr-3 text-green-500"></i> Copy Link
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Post Body */}
      <div className="px-4 pb-3">
        {isEditing ? (
          <div className="space-y-2">
            <textarea 
              value={editContent} onChange={e => setEditContent(e.target.value)}
              className="w-full border rounded-lg p-3 outline-none focus:ring-1 focus:ring-blue-500 text-sm bg-gray-50"
            />
            <div className="flex justify-end space-x-2">
              <button onClick={() => setIsEditing(false)} className="px-3 py-1 text-xs font-bold text-gray-500">Cancel</button>
              <button onClick={handleUpdate} className="px-4 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg">Save</button>
            </div>
          </div>
        ) : (
          post.type === 'styled' ? (
            <div className="w-full min-h-[250px] flex items-center justify-center p-8 text-center text-white text-2xl font-extrabold rounded-md shadow-inner" style={{ background: post.background }}>
              {renderTextWithLinks(post.content)}
            </div>
          ) : (
            <>
              <p className="mb-3 whitespace-pre-wrap text-[15px] leading-relaxed text-gray-800">
                {renderTextWithLinks(post.content)}
              </p>
              
              {/* YouTube Embed Integration */}
              {youtubeId && (
                <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-gray-100 bg-black mb-3 shadow-md">
                  <iframe
                    width="100%"
                    height="100%"
                    src={`https://www.youtube.com/embed/${youtubeId}?rel=0&modestbranding=1&enablejsapi=1&origin=${window.location.origin}`}
                    title="YouTube video player"
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="absolute inset-0"
                  ></iframe>
                </div>
              )}

              {post.imageUrl && (
                <div className="rounded-lg overflow-hidden border border-gray-100 bg-gray-50 mb-3">
                  <img src={post.imageUrl} className="w-full h-auto max-h-[600px] object-contain mx-auto" alt="" />
                </div>
              )}
            </>
          )
        )}
      </div>

      {/* Post Stats */}
      <div className="px-4 py-2 flex items-center justify-between text-gray-500 text-[12px] border-b mx-4">
        <div className="flex items-center space-x-1">
          <span className="bg-blue-500 text-white w-5 h-5 rounded-full flex items-center justify-center text-[10px]">
            <i className="fas fa-thumbs-up"></i>
          </span>
          <span className="font-semibold">{(post.likes || []).length}</span>
        </div>
        <div className="flex space-x-3 font-medium">
          <button onClick={() => setShowComments(!showComments)} className="hover:underline">
            {(post.comments || []).length} comments
          </button>
        </div>
      </div>

      {/* Post Actions */}
      <div className="flex px-4 py-1 mx-2">
        <button onClick={handleLike} className={`flex-1 flex items-center justify-center space-x-2 p-2 hover:bg-gray-50 rounded-md font-bold text-sm transition-colors ${isLiked ? 'text-blue-600' : 'text-gray-600'}`}>
          <i className={`${isLiked ? 'fas' : 'far'} fa-thumbs-up`}></i>
          <span>Like</span>
        </button>
        <button onClick={() => setShowComments(!showComments)} className="flex-1 flex items-center justify-center space-x-2 p-2 hover:bg-gray-50 rounded-md text-gray-600 font-bold text-sm transition-colors">
          <i className="far fa-comment"></i>
          <span>Comment</span>
        </button>
        <button onClick={handleShare} className="flex-1 flex items-center justify-center space-x-2 p-2 hover:bg-gray-50 rounded-md text-gray-600 font-bold text-sm transition-colors">
          <i className="fas fa-share"></i>
          <span>Share</span>
        </button>
      </div>

      {/* Comments Section */}
      {showComments && (
        <div className="bg-gray-50 p-4 border-t space-y-3">
          {currentUser && (
            <form onSubmit={handleComment} className="flex space-x-2 mb-4">
              <img src={currentUser.profilePic || defaultAvatar(currentUser.name)} className="w-8 h-8 rounded-full object-cover border shadow-sm" alt="" />
              <input 
                type="text" value={commentText} onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 bg-white rounded-full px-4 py-1.5 focus:outline-none text-sm border border-gray-200 focus:border-blue-300 transition-all shadow-sm"
              />
            </form>
          )}
          <div className="space-y-4 max-h-[400px] overflow-y-auto custom-scrollbar">
            {(post.comments || []).map(comment => {
              const commenterProf = commentProfiles[comment.authorId];
              return (
                <div key={comment.id} className="flex space-x-2 animate-pop-in">
                  <Link to={`/profile/${commenterProf?.username || ''}`}>
                    <img src={commenterProf?.profilePic || defaultAvatar(comment.authorName)} className="w-8 h-8 rounded-full object-cover border shadow-sm" alt="" />
                  </Link>
                  <div className="bg-white border border-gray-100 rounded-2xl px-4 py-2 max-w-[90%] shadow-sm relative group">
                    <Link to={`/profile/${commenterProf?.username || ''}`} className="font-bold text-[11px] text-gray-900 hover:underline flex items-center gap-1">
                      {commenterProf?.name || comment.authorName}
                      {commenterProf?.isVerified && <VerifyBadge />}
                    </Link>
                    <p className="text-sm text-gray-700 leading-snug">{renderTextWithLinks(comment.text)}</p>
                  </div>
                </div>
              );
            })}
            {(post.comments || []).length === 0 && (
              <p className="text-center text-gray-400 text-xs py-4 italic">No comments yet. Be the first to comment!</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PostCard;
